// signing.ts — assinatura digital ECDSA P-256 (WebCrypto) da entrega verificada.
//
// POR QUE ASSINATURA ASSIMÉTRICA E NÃO HMAC: no HMAC, quem verifica precisa
// do mesmo segredo de quem assina — e o segredo da loja teria que viver no
// navegador (foi o que o CodeQL apontou: `clear-text-storage-of-sensitive-data`).
// Com ECDSA, a loja assina com a chave PRIVADA (guardada no cofre com senha,
// ver keyvault.ts) e QUALQUER UM verifica com a chave PÚBLICA — que viaja no
// próprio link e não é segredo. O cliente verifica sem que nenhum segredo
// exista no navegador dele. É a arquitetura correta do produto (e a que o
// back-end vai usar: a privada vive no servidor).
//
// Curva P-256 + SHA-256 (o par padrão do WebCrypto; assinaturas de 64 bytes).
// A assinatura viaja em base64url (88 caracteres) e a chave pública como
// base64url do JSON {x, y} (~130 caracteres) — o link continua curto o
// bastante para o WhatsApp.
//
// WebCrypto exige contexto seguro (https ou localhost) — o Pages é https e o
// `vite preview` em 127.0.0.1 é tratado como seguro. Sem `crypto.subtle`, o
// app informa o problema em vez de fingir que assinou (fail-closed).

export interface PublicKeyParts {
  x: string;
  y: string;
}

const enc = new TextEncoder();

function subtle(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error('Assinatura digital indisponível neste navegador (WebCrypto ausente).');
  }
  return cryptoObj.subtle;
}

export function bytesToBase64url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

export function base64urlToBytes(value: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const padded = value.replaceAll('-', '+').replaceAll('_', '/');
    const binary = atob(padded);
    const out: Uint8Array<ArrayBuffer> = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

/** Gera um par de chaves ECDSA P-256 novo. */
export async function generateKeyPair(): Promise<CryptoKeyPair> {
  return subtle().generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
}

/** Exporta a parte pública como {x, y} (base64url). */
export async function exportPublicKey(key: CryptoKey): Promise<PublicKeyParts> {
  const jwk = await subtle().exportKey('jwk', key);
  if (!jwk.x || !jwk.y) throw new Error('Chave pública inválida.');
  return { x: jwk.x, y: jwk.y };
}

/** Importa a parte pública {x, y} para verificar. Devolve null se inválida. */
export async function importPublicKey(parts: PublicKeyParts): Promise<CryptoKey | null> {
  if (!parts || typeof parts.x !== 'string' || typeof parts.y !== 'string') return null;
  try {
    return await subtle().importKey(
      'jwk',
      { kty: 'EC', crv: 'P-256', x: parts.x, y: parts.y, ext: true },
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['verify'],
    );
  } catch {
    return null;
  }
}

/** Codifica a chave pública para o parâmetro `pub` do link. */
export function encodePublicKey(parts: PublicKeyParts): string {
  return bytesToBase64url(enc.encode(JSON.stringify(parts)));
}

/** Decodifica o parâmetro `pub` do link. Devolve null se inválido. */
export function decodePublicKey(value: string): PublicKeyParts | null {
  if (!value || value.length > 512) return null;
  const bytes = base64urlToBytes(value);
  if (!bytes) return null;
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { x, y } = parsed as Record<string, unknown>;
    if (typeof x !== 'string' || typeof y !== 'string') return null;
    if (!/^[A-Za-z0-9_-]{43}$/.test(x) || !/^[A-Za-z0-9_-]{43}$/.test(y)) return null;
    return { x, y };
  } catch {
    return null;
  }
}

/** Assina a mensagem canônica. Devolve a assinatura em base64url. */
export async function signMessage(privateKey: CryptoKey, message: string): Promise<string> {
  const sig = await subtle().sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, enc.encode(message));
  return bytesToBase64url(new Uint8Array(sig));
}

/**
 * Verifica a assinatura. Devolve falso para assinatura ausente, malformada
 * ou diferente — nunca "verdadeiro por falta de dado" (fail-closed).
 */
export async function verifyMessage(publicKey: CryptoKey, signature: string, message: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{86,88}$/.test(signature)) return false;
  const sigBytes = base64urlToBytes(signature);
  if (!sigBytes || sigBytes.length !== 64) return false;
  try {
    return await subtle().verify({ name: 'ECDSA', hash: 'SHA-256' }, publicKey, sigBytes, enc.encode(message));
  } catch {
    return false;
  }
}

/** Impressão digital curta da chave pública (para reconhecer a chave da loja). */
export function publicKeyFingerprint(parts: PublicKeyParts): string {
  return `${parts.x.slice(0, 8)}…${parts.y.slice(-8)}`;
}
