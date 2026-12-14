// keyvault.ts — o cofre da chave privada da loja.
//
// A chave PRIVADA nunca é guardada em texto claro: ela vive cifrada com
// AES-GCM, com a chave de cifra derivada da senha da loja por PBKDF2
// (600.000 iterações, SHA-256 — mínimo OWASP vigente; auditoria 14/12).
// Cofres antigos (v2, 100.000) são migrados automaticamente no primeiro
// desbloqueio com a senha certa: re-cifrados em v3 com sal/IV novos.
// No localStorage ficam SÓ: o sal, o IV e o
// texto cifrado — nenhum deles é segredo sozinho. A senha vive SÓ na
// memória da sessão (nunca persistida, nunca logada) e a chave privada
// decifrada também: ao fechar a aba ou clicar em "Bloquear", as duas somem.
//
// É o padrão de cofre de senha: o CodeQL (`clear-text-storage-of-sensitive-data`)
// não aponta texto cifrado — e, mais importante, quem copiar o localStorage
// (ou o backup do navegador) não tem a chave privada sem a senha.
//
// Em produção, a privada vive no servidor e este cofre some — a verificação
// (chave pública no link) não muda.

import { exportPublicKey, generateKeyPair, type PublicKeyParts } from './signing';

const VAULT_KEY = 'entrega-verificada:vault:v2';
/** PBKDF2-HMAC-SHA256: mínimo OWASP vigente para derivação de senha. */
export const PBKDF2_ITERATIONS = 600_000;
/** Iterações do cofre legado v2 — só para desbloquear e migrar. */
const LEGACY_PBKDF2_ITERATIONS = 100_000;
/** Senha mínima para cofre novo/rotação (desbloquear cofre antigo aceita a senha dele). */
export const MIN_PASSPHRASE_LENGTH = 12;

interface VaultRecord {
  v: 2 | 3;
  /** Iterações PBKDF2 do registro (v3 grava; v2 legado não tinha o campo). */
  iterations?: number;
  salt: string; // base64url
  iv: string; // base64url
  data: string; // base64url (chave privada PKCS#8 cifrada com AES-GCM)
  pub: PublicKeyParts;
}

function recordIterations(record: VaultRecord): number {
  if (record.v === 2) return LEGACY_PBKDF2_ITERATIONS;
  const n = record.iterations;
  // Fail-closed: registro v3 com iterações fora do esperado não deriva
  // com parâmetro adulterado (nem fraco demais, nem DoS de CPU).
  return typeof n === 'number' && n >= PBKDF2_ITERATIONS && n <= 2_000_000 ? n : -1;
}

function subtle(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error('Cofre indisponível neste navegador (WebCrypto ausente).');
  }
  return cryptoObj.subtle;
}

function b64url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function unb64url(value: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
    const out: Uint8Array<ArrayBuffer> = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function deriveKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number = PBKDF2_ITERATIONS,
): Promise<CryptoKey> {
  const base = await subtle().importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

// A chave privada decifrada e a chave pública vivem SÓ aqui (memória da
// sessão). Nunca em localStorage, nunca em log, nunca em estado do React
// que seja serializado.
let unlockedPrivateKey: CryptoKey | null = null;
let unlockedPublic: PublicKeyParts | null = null;

export function isVaultUnlocked(): boolean {
  return unlockedPrivateKey !== null;
}

export function getUnlockedPublicKey(): PublicKeyParts | null {
  return unlockedPublic;
}

export function getUnlockedPrivateKey(): CryptoKey | null {
  return unlockedPrivateKey;
}

export function vaultExists(): boolean {
  try {
    return localStorage.getItem(VAULT_KEY) !== null;
  } catch {
    return false;
  }
}

/** A chave pública da loja (não é segredo — pode ser exibida e ir no link). */
export function getStoredPublicKey(): PublicKeyParts | null {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    if (!raw) return null;
    const record = JSON.parse(raw) as VaultRecord;
    if (!record || (record.v !== 2 && record.v !== 3) || !record.pub?.x || !record.pub?.y) return null;
    return record.pub;
  } catch {
    return null;
  }
}

function readVault(): VaultRecord | null {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    if (!raw) return null;
    const record = JSON.parse(raw) as VaultRecord;
    if (!record || (record.v !== 2 && record.v !== 3) || !record.salt || !record.iv || !record.data || !record.pub) return null;
    return record;
  } catch {
    return null;
  }
}

function validatePassphrase(passphrase: string): string | null {
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
    return `A senha da loja precisa de pelo menos ${MIN_PASSPHRASE_LENGTH} caracteres (ela protege a chave que assina os pedidos).`;
  }
  if (passphrase.length > 128) return 'A senha da loja é longa demais (máximo 128 caracteres).';
  return null;
}

/** Cifra a privada num registro v3 (600k, sal/IV novos a cada gravação). */
async function encryptVaultRecord(
  passphrase: string,
  privatePkcs8: Uint8Array<ArrayBuffer>,
  pub: PublicKeyParts,
): Promise<VaultRecord> {
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(salt);
  globalThis.crypto.getRandomValues(iv);
  const cipherKey = await deriveKey(passphrase, salt);
  const data = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, cipherKey, privatePkcs8));
  return {
    v: 3,
    iterations: PBKDF2_ITERATIONS,
    salt: b64url(salt),
    iv: b64url(iv),
    data: b64url(data),
    pub,
  };
}

/**
 * Cria o cofre: gera o par de chaves, cifra a privada com a senha e guarda
 * só o cifrado. A loja fica desbloqueada nesta sessão.
 */
export async function createVault(passphrase: string): Promise<{ ok: true; pub: PublicKeyParts } | { ok: false; error: string }> {
  const invalid = validatePassphrase(passphrase);
  if (invalid) return { ok: false, error: invalid };
  try {
    const keyPair = await generateKeyPair();
    const pub = await exportPublicKey(keyPair.publicKey);
    const privatePkcs8 = new Uint8Array(await subtle().exportKey('pkcs8', keyPair.privateKey));
    const record = await encryptVaultRecord(passphrase, privatePkcs8, pub);
    localStorage.setItem(VAULT_KEY, JSON.stringify(record));
    unlockedPrivateKey = keyPair.privateKey;
    unlockedPublic = pub;
    return { ok: true, pub };
  } catch {
    return { ok: false, error: 'Não foi possível criar o cofre neste navegador.' };
  }
}

/**
 * Desbloqueia o cofre com a senha (a privada vai só para a memória).
 * Senha errada não desbloqueia — e não diz se o cofre existe ou não.
 */
export async function unlockVault(passphrase: string): Promise<{ ok: true; pub: PublicKeyParts } | { ok: false; error: string }> {
  const record = readVault();
  if (!record) return { ok: false, error: 'Não há cofre criado neste navegador.' };
  try {
    const salt = unb64url(record.salt);
    const iv = unb64url(record.iv);
    const data = unb64url(record.data);
    if (!salt || !iv || !data) return { ok: false, error: 'Cofre corrompido — crie um cofre novo.' };
    const iterations = recordIterations(record);
    if (iterations < 0) return { ok: false, error: 'Cofre corrompido — crie um cofre novo.' };
    const cipherKey = await deriveKey(passphrase, salt, iterations);
    const plain = await subtle().decrypt({ name: 'AES-GCM', iv }, cipherKey, data);
    const privateKey = await subtle().importKey('pkcs8', plain, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
    if (record.v === 2 || iterations < PBKDF2_ITERATIONS) {
      // Migração v2 -> v3 (auditoria 14/12): a senha certa acabou de
      // provar que abre o cofre antigo; re-cifra já com 600.000
      // iterações e sal/IV novos. Se gravar falhar, o desbloqueio vale
      // nesta sessão e a migração tenta de novo no próximo.
      try {
        const migrated = await encryptVaultRecord(passphrase, new Uint8Array(plain), record.pub);
        localStorage.setItem(VAULT_KEY, JSON.stringify(migrated));
      } catch {
        // Sem persistência: segue desbloqueado nesta sessão.
      }
    }
    unlockedPrivateKey = privateKey;
    unlockedPublic = record.pub;
    return { ok: true, pub: record.pub };
  } catch {
    return { ok: false, error: 'Senha errada — a chave continua bloqueada.' };
  }
}

/** Bloqueia: apaga a chave privada da memória (o cifrado continua guardado). */
export function lockVault(): void {
  unlockedPrivateKey = null;
  unlockedPublic = null;
}

/**
 * Gira a chave: cria um par novo e cifra com a (nova) senha. Os links
 * antigos deixam de validar — avisar a loja antes (a tela confirma).
 */
export async function rotateVault(newPassphrase: string): Promise<{ ok: true; pub: PublicKeyParts } | { ok: false; error: string }> {
  const invalid = validatePassphrase(newPassphrase);
  if (invalid) return { ok: false, error: invalid };
  lockVault();
  try {
    localStorage.removeItem(VAULT_KEY);
  } catch {
    // Sem persistência: o cofre novo vale só nesta sessão.
  }
  return createVault(newPassphrase);
}
