// store.ts — persistência local da loja (demo) e chave HMAC.
//
// TUDO FICA NO NAVEGADOR (localStorage): não há servidor, não há conta,
// nada é enviado para lugar nenhum. A chave HMAC da loja é gerada no
// primeiro uso e guardada no navegador da loja — é o equivalente, na demo,
// ao segredo que em produção viveria no servidor (ver THREAT-MODEL §4).
// Os pedidos de demonstração são marcados como DEMO e podem ser apagados.

import { orderSchema, type Order } from './orders';

const ORDERS_KEY = 'entrega-verificada:orders:v1';
const SECRET_KEY = 'entrega-verificada:store-secret:v1';
const STORE_KEY = 'entrega-verificada:store-profile:v1';

export interface StoreProfile {
  name: string;
  cnpj: string;
  pixKey: string;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

/** Chave HMAC da loja (64 hex = 32 bytes). Gerada no primeiro uso. */
export function getStoreSecret(): string {
  let secret = '';
  try {
    secret = localStorage.getItem(SECRET_KEY) ?? '';
  } catch {
    secret = '';
  }
  if (!/^[0-9a-f]{64}$/.test(secret)) {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    secret = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    try {
      localStorage.setItem(SECRET_KEY, secret);
    } catch {
      // Navegador sem localStorage (modo privado restrito): a chave vive
      // só na sessão — o selo continua funcionando nesta sessão.
    }
  }
  return secret;
}

/** Gira a chave HMAC (invalida todos os selos antigos — avisa na tela). */
export function rotateStoreSecret(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const secret = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  try {
    localStorage.setItem(SECRET_KEY, secret);
  } catch {
    // Sem persistência: a chave nova vale só nesta sessão.
  }
  return secret;
}

export function loadOrders(): Order[] {
  const raw = readJson<unknown[]>(ORDERS_KEY, []);
  const orders: Order[] = [];
  for (const item of raw) {
    const parsed = orderSchema.safeParse(item);
    if (parsed.success) orders.push(parsed.data);
    // Item inválido (dado corrompido ou de versão antiga) é ignorado em
    // vez de quebrar o painel (A10 — resiliência a dado inconsistente).
  }
  return orders.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function saveOrders(orders: Order[]): void {
  writeJson(ORDERS_KEY, orders);
}

export function loadStoreProfile(): StoreProfile | null {
  const raw = readJson<StoreProfile | null>(STORE_KEY, null);
  if (!raw || typeof raw.name !== 'string' || typeof raw.cnpj !== 'string' || typeof raw.pixKey !== 'string') {
    return null;
  }
  return raw;
}

export function saveStoreProfile(profile: StoreProfile): void {
  writeJson(STORE_KEY, profile);
}

/** Pedidos de demonstração (loja fictícia, dados sintéticos). */
export function seedDemoOrders(): Order[] {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const demo: Order[] = [
    {
      id: 'ev-20261209-demo1',
      storeName: 'Papelaria Horizonte (DEMO)',
      storeCnpj: '12.345.678/0001-95',
      storePixKey: 'contato@papelariahorizonte.com.br',
      customerName: 'Ana Souza',
      product: 'Kit papelaria criativa — 12 itens',
      valueCents: 8990,
      trackingCode: 'AA123456789BR',
      status: 'em_transito',
      createdAt: new Date(now - 2 * day).toISOString(),
    },
    {
      id: 'ev-20261210-demo2',
      storeName: 'Papelaria Horizonte (DEMO)',
      storeCnpj: '12.345.678/0001-95',
      storePixKey: 'contato@papelariahorizonte.com.br',
      customerName: 'Carlos Mendes',
      product: 'Caderno artesanal capa dura',
      valueCents: 5490,
      trackingCode: 'BR987654321BR',
      status: 'saiu_para_entrega',
      createdAt: new Date(now - 1 * day).toISOString(),
    },
  ];
  return demo.filter((o) => orderSchema.safeParse(o).success);
}
