// orders.ts — o pedido assinado que viaja INTEIRO no link.
//
// O QUE A ASSINATURA PROVA — E O QUE NÃO PROVA (auditoria 14/12): a loja
// assina o pedido com a chave PRIVADA dela (cofre com senha, keyvault.ts)
// e o link carrega o payload completo + assinatura + chave PÚBLICA, então
// abre em qualquer aparelho, sem servidor. Verificar com a pública do
// próprio link prova CONSISTÊNCIA: os dados não foram alterados depois de
// assinados por quem tem a privada correspondente. NÃO prova sozinho que
// quem assinou é a loja: um golpista gera o próprio par de chaves e
// assina dados falsos com nome/CNPJ de outra loja. A identidade só fecha
// com a âncora fora do link: o fingerprint SHA-256 da chave pública
// (signing.ts) publicado num canal oficial da loja e conferido pelo
// cliente na tela. Sem fingerprint conferido, a tela diz "assinatura
// consistente, loja não confirmada" — nunca "autenticidade da loja".
// Ver THREAT-MODEL §2.

import { z } from 'zod';
import {
  base64urlToBytes, bytesToBase64url, decodePublicKey, encodePublicKey, fingerprintsMatch,
  importPublicKey, publicKeyFingerprint, signMessage, verifyMessage, type PublicKeyParts,
} from './signing';
import { isValidCnpj } from './cnpj';
import { isValidPixKey } from './pix';
import { isValidTrackingCode, normalizeTrackingCode } from './tracking';

export const ORDER_STATUSES = [
  'criado',
  'postado',
  'em_transito',
  'saiu_para_entrega',
  'entregue',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  criado: 'Pedido criado',
  postado: 'Postado nos Correios',
  em_transito: 'Em trânsito',
  saiu_para_entrega: 'Saiu para entrega',
  entregue: 'Entregue',
};

export const STATUS_INDEX: Record<OrderStatus, number> = {
  criado: -1,
  postado: 0,
  em_transito: 2,
  saiu_para_entrega: 3,
  entregue: 4,
};

export const orderSchema = z.object({
  id: z.string().min(6).max(24).regex(/^[a-z0-9-]+$/),
  storeName: z.string().trim().min(2).max(80),
  storeCnpj: z.string().refine(isValidCnpj, 'CNPJ inválido'),
  storePixKey: z.string().refine(isValidPixKey, 'Chave Pix inválida'),
  customerName: z.string().trim().min(2).max(80),
  product: z.string().trim().min(2).max(120),
  valueCents: z.number().int().min(1).max(100_000_000),
  trackingCode: z
    .string()
    .transform((v) => normalizeTrackingCode(v))
    .refine(isValidTrackingCode, 'Código de rastreio inválido (formato: AA123456789BR)'),
  status: z.enum(ORDER_STATUSES),
  createdAt: z.string().datetime(),
});

export type Order = z.infer<typeof orderSchema>;

/**
 * Pedido guardado: o pedido + a assinatura + a chave pública (o que o link
 * carrega). A assinatura e a pública NÃO entram na mensagem assinada — elas
 * são o envelope, não o conteúdo.
 */
export const storedOrderSchema = orderSchema.extend({
  sig: z.string().regex(/^[A-Za-z0-9_-]{86,88}$/),
  pub: z.string().min(10).max(512),
});

export type StoredOrder = z.infer<typeof storedOrderSchema>;

/**
 * Mensagem canônica assinada (v3): JSON de um array com TODOS os campos
 * exibidos — inclusive `status` e `createdAt` (auditoria 14/12: antes
 * ficavam fora e adulterar o status não quebrava o selo). JSON de array é
 * inequívoco: cada campo é delimitado e escapado pela própria sintaxe,
 * sem a ambiguidade do `join('|')` legado (cliente "a|b" + produto "c"
 * colidia com cliente "a" + produto "b|c"). Qualquer mudança em qualquer
 * campo quebra a assinatura; avançar o status exige re-assinar (Painel).
 */
export function signedMessage(order: Order): string {
  return JSON.stringify([
    'entrega-verificada:v3',
    order.id,
    order.storeName.trim(),
    order.storeCnpj.replace(/\D/g, ''),
    order.storePixKey.trim(),
    order.customerName.trim(),
    order.product.trim(),
    order.valueCents,
    normalizeTrackingCode(order.trackingCode),
    order.status,
    order.createdAt,
  ]);
}

/**
 * Mensagem legada (v2, `join('|')`, sem status/createdAt) — SÓ para
 * verificar links/pedidos antigos já compartilhados. Nunca assina nada
 * novo. Quem verifica pela v2 é marcado como legado na tela: status e
 * data de criação desse pedido NÃO estão cobertos pela assinatura.
 */
export function legacySignedMessage(order: Order): string {
  return [
    'entrega-verificada:v2',
    order.id,
    order.storeName.trim(),
    order.storeCnpj.replace(/\D/g, ''),
    order.storePixKey.trim(),
    order.customerName.trim(),
    order.product.trim(),
    String(order.valueCents),
    normalizeTrackingCode(order.trackingCode),
  ].join('|');
}

/** Assina o pedido com a chave privada da loja (desbloqueada). */
export async function signOrder(privateKey: CryptoKey, order: Order): Promise<string> {
  return signMessage(privateKey, signedMessage(order));
}

export interface OrderAssessment {
  /** Assinatura confere com a chave pública do link (consistência). */
  valid: boolean;
  /** Verificou pela mensagem legada v2 (status/createdAt NÃO assinados). */
  legacy: boolean;
  /** Fingerprint SHA-256 completo da chave pública do link ('' se inválida). */
  fingerprint: string;
  /**
   * Identidade da loja confirmada: assinatura válida E fingerprint
   * esperado (do canal oficial da loja) igual ao da chave do link.
   * Sem fingerprint esperado conferido é sempre falso — assinatura
   * consistente não é autenticidade da loja.
   */
  identityConfirmed: boolean;
}

/**
 * Avalia o pedido: consistência da assinatura (v3, com fallback legado
 * v2 para links antigos) + âncora de identidade por fingerprint.
 * Fail-closed: chave/assinatura inválida => tudo falso.
 */
export async function assessOrderSignature(
  pubParam: string,
  order: Order,
  signature: string,
  expectedFingerprint = '',
): Promise<OrderAssessment> {
  const parts = decodePublicKey(pubParam);
  if (!parts) return { valid: false, legacy: false, fingerprint: '', identityConfirmed: false };
  const fingerprint = await publicKeyFingerprint(parts);
  const publicKey = await importPublicKey(parts);
  if (!publicKey) return { valid: false, legacy: false, fingerprint, identityConfirmed: false };
  const validV3 = await verifyMessage(publicKey, signature, signedMessage(order));
  const legacy = !validV3 && (await verifyMessage(publicKey, signature, legacySignedMessage(order)));
  const valid = validV3 || legacy;
  return {
    valid,
    legacy,
    fingerprint,
    identityConfirmed: valid && fingerprintsMatch(expectedFingerprint, fingerprint),
  };
}

/**
 * Verifica só a consistência da assinatura com a chave pública do link.
 * Devolve falso para chave pública inválida, assinatura ausente, curta ou
 * diferente — nunca "verdadeiro por falta de dado" (fail-closed).
 * ATENÇÃO: verdadeiro aqui NÃO é autenticidade da loja (ver
 * assessOrderSignature + fingerprint).
 */
export async function verifyOrderSignature(pubParam: string, order: Order, signature: string): Promise<boolean> {
  return (await assessOrderSignature(pubParam, order, signature)).valid;
}

/** Teto do payload do link (pedido completo em base64url). */
export const MAX_ORDER_PAYLOAD_CHARS = 4096;

/**
 * Codifica o pedido COMPLETO (dados + sig + pub) para o parâmetro `d` do
 * link: é o que faz o link abrir no aparelho do cliente, sem depender do
 * localStorage da loja (auditoria 14/12). Nada aqui é segredo — a
 * integridade vem da assinatura, a identidade do fingerprint conferido.
 */
export function encodeOrderPayload(order: StoredOrder): string {
  return bytesToBase64url(new TextEncoder().encode(JSON.stringify(order)));
}

/**
 * Decodifica e valida (schema estrito) o payload `d` do link. Devolve
 * null para qualquer coisa fora do formato — fail-closed, sem exceção.
 */
export function decodeOrderPayload(payload: string): StoredOrder | null {
  if (!payload || payload.length > MAX_ORDER_PAYLOAD_CHARS) return null;
  const bytes = base64urlToBytes(payload);
  if (!bytes) return null;
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    const result = z.strictObject(storedOrderSchema.shape).safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/** Link de verificação com o payload assinado completo (abre em qualquer aparelho). */
export function verifyLinkHash(order: StoredOrder): string {
  return `#/verificar?d=${encodeURIComponent(encodeOrderPayload(order))}`;
}

/** A chave pública (em parâmetro de link) de um par {x, y}. */
export function publicKeyParam(parts: PublicKeyParts): string {
  return encodePublicKey(parts);
}

/** Gera um id de pedido legível: EV-20261210-XXXX (4 letras/dígitos). */
export function newOrderId(now = new Date()): string {
  const date = now.toISOString().slice(0, 10).replaceAll('-', '');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  for (const b of bytes) suffix += alphabet[b % alphabet.length];
  return `ev-${date.toLowerCase()}-${suffix.toLowerCase()}`;
}

/** Formata centavos em R$ (pt-BR). */
export function formatBrl(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Data curta em pt-BR (ex.: 10 de dez. de 2026). */
export function formatDatePt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'data inválida';
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Data + hora em pt-BR. */
export function formatDateTimePt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'data inválida';
  return date.toLocaleString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/**
 * Mensagem de WhatsApp da loja para o cliente, com o link verificável.
 * O link é o da própria página (mesma origem) — nunca um domínio novo.
 */
export function whatsappMessage(order: StoredOrder, verifyUrl: string): string {
  return [
    `Olá, ${order.customerName}! Seu pedido ${order.product} (${formatBrl(order.valueCents)}) foi postado.`,
    '',
    `Confira a entrega verificada aqui: ${verifyUrl}`,
    '',
    `Rastreio oficial: ${normalizeTrackingCode(order.trackingCode)}`,
    'Na página, confira o fingerprint da chave da loja com o publicado no canal oficial da loja antes de pagar — é ele que confirma que o pedido é da loja de verdade.',
    'A loja nunca pede taxa extra por Pix em outro link.',
  ].join('\n');
}

/** Avança o status para o próximo da máquina de estados (ou null no fim). */
export function nextStatus(status: OrderStatus): OrderStatus | null {
  const idx = ORDER_STATUSES.indexOf(status);
  return idx >= 0 && idx < ORDER_STATUSES.length - 1 ? ORDER_STATUSES[idx + 1] : null;
}

/** Verdadeiro quando a transição de status é permitida (só para frente, 1 passo). */
export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_STATUSES.indexOf(to) === ORDER_STATUSES.indexOf(from) + 1;
}
