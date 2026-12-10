// orders.ts — o pedido e a assinatura digital que prova a autenticidade.
//
// COMO O GOLPE É DERROTADO: a loja assina o pedido com a chave PRIVADA dela
// (guardada no cofre com senha, ver keyvault.ts) e o link carrega a
// assinatura + a chave PÚBLICA. O cliente abre o link e o app verifica a
// assinatura com a chave pública: se qualquer dado foi alterado (valor,
// chave Pix, rastreio), a assinatura não bate e o selo some. O golpista não
// tem a chave privada da loja — então não consegue forjar um selo válido,
// mesmo clonando a aparência da página. E a verificação não precisa de
// nenhum segredo: a chave pública não é segredo. Ver THREAT-MODEL §2.

import { z } from 'zod';
import { decodePublicKey, encodePublicKey, importPublicKey, signMessage, verifyMessage, type PublicKeyParts } from './signing';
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

/** Mensagem canônica assinada: qualquer mudança em um campo quebra o selo. */
export function signedMessage(order: Order): string {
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

/**
 * Verifica a assinatura de um pedido com a chave pública do link.
 * Devolve falso para chave pública inválida, assinatura ausente, curta ou
 * diferente — nunca "verdadeiro por falta de dado" (fail-closed, OWASP A10:2025).
 */
export async function verifyOrderSignature(pubParam: string, order: Order, signature: string): Promise<boolean> {
  const parts = decodePublicKey(pubParam);
  if (!parts) return false;
  const publicKey = await importPublicKey(parts);
  if (!publicKey) return false;
  return verifyMessage(publicKey, signature, signedMessage(order));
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
    'Na página você vê o selo de autenticidade, o CNPJ da loja e a chave Pix verificada.',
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
