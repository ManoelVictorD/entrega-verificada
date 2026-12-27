// pix.ts — validação e mascaramento de chave Pix (Banco Central).
// Tipos aceitos: CPF, CNPJ, e-mail, telefone celular (+55) e EVP (UUID).
// A chave NUNCA é exibida inteira na página pública: só a forma mascarada.

import { isValidCnpj, isValidCpf, onlyDigits } from './cnpj';

export type PixKeyType = 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria' | 'invalida';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Detecta o tipo da chave Pix. Devolve 'invalida' quando o formato não fecha. */
export function pixKeyType(key: string): PixKeyType {
  const trimmed = key.trim();
  if (UUID_RE.test(trimmed)) return 'aleatoria';
  if (EMAIL_RE.test(trimmed)) return 'email';
  const digits = onlyDigits(trimmed);
  if (digits.length === 11 && isValidCpf(trimmed)) return 'cpf';
  if (digits.length === 14 && isValidCnpj(trimmed)) return 'cnpj';
  // Telefone: 10 ou 11 dígitos (DDD + número) ou com +55.
  const phone = trimmed.replace(/^\+55/, '');
  const phoneDigits = onlyDigits(phone);
  const isPhone =
    /^[1-9]\d$/.test(phoneDigits.slice(0, 2)) &&
    ((phoneDigits.length === 11 && phoneDigits[2] === '9') ||
      (phoneDigits.length === 10 && /^[2-5]$/.test(phoneDigits[2])));
  if (isPhone && phoneDigits.length === onlyDigits(phone).length) {
    return 'telefone';
  }
  return 'invalida';
}

/** Verdadeiro quando a chave Pix tem formato válido (qualquer tipo). */
export function isValidPixKey(key: string): boolean {
  return pixKeyType(key) !== 'invalida';
}

/**
 * Mascara a chave para exibição pública: mostra só o suficiente para o
 * cliente reconhecer a chave dele, sem expor a chave inteira a quem abrir
 * a página (LGPD — minimização, B7; a chave completa só existe no painel
 * da loja, nunca na página pública).
 */
export function maskPixKey(key: string): string {
  const type = pixKeyType(key);
  const trimmed = key.trim();
  switch (type) {
    case 'cpf': {
      const d = onlyDigits(trimmed);
      return `***.${d.slice(3, 6)}.***-${d.slice(9)}`;
    }
    case 'cnpj': {
      const d = onlyDigits(trimmed);
      return `${d.slice(0, 2)}.***.***/****-${d.slice(12)}`;
    }
    case 'email': {
      const [user, domain] = trimmed.split('@');
      return `${user.slice(0, 2)}***@${domain}`;
    }
    case 'telefone': {
      const d = onlyDigits(trimmed.replace(/^\+55/, ''));
      return `(${d.slice(0, 2)}) *****${d.slice(-4)}`;
    }
    case 'aleatoria':
      return `${trimmed.slice(0, 8)}-****-****-****-************`.slice(0, 23) + '…';
    default:
      return 'chave inválida';
  }
}

/** Rótulo em linguagem simples do tipo da chave. */
export function pixKeyTypeLabel(type: PixKeyType): string {
  switch (type) {
    case 'cpf': return 'CPF';
    case 'cnpj': return 'CNPJ';
    case 'email': return 'e-mail';
    case 'telefone': return 'telefone celular';
    case 'aleatoria': return 'chave aleatória (EVP)';
    default: return 'inválida';
  }
}
