// store.ts — persistência local da loja (demo).
//
// TUDO FICA NO NAVEGADOR (localStorage): não há servidor, não há conta,
// nada é enviado para lugar nenhum. Os pedidos guardam a assinatura e a
// chave PÚBLICA (nenhuma das duas é segredo). A chave PRIVADA nunca passa
// por aqui — ela vive cifrada no cofre (keyvault.ts).

import { storedOrderSchema, type StoredOrder } from './orders';
import { DEMO_ORDERS } from './demo';

const ORDERS_KEY = 'entrega-verificada:orders:v2';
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

export function loadOrders(): StoredOrder[] {
  const raw = readJson<unknown[]>(ORDERS_KEY, []);
  const orders: StoredOrder[] = [];
  for (const item of raw) {
    const parsed = storedOrderSchema.safeParse(item);
    if (parsed.success) orders.push(parsed.data);
    // Item inválido (dado corrompido ou de versão antiga) é ignorado em
    // vez de quebrar o painel (A10 — resiliência a dado inconsistente).
  }
  return orders.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function saveOrders(orders: StoredOrder[]): void {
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

/** Pedidos de demonstração (loja fictícia, dados sintéticos, pré-assinados). */
export function seedDemoOrders(): StoredOrder[] {
  return DEMO_ORDERS.filter((o) => storedOrderSchema.safeParse(o).success);
}
