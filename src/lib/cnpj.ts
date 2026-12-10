// cnpj.ts — validação e formatação de CNPJ (dígitos verificadores, Módulo 11).
// Regra oficial da Receita Federal: 12 dígitos base + 2 dígitos verificadores.

/** Só os dígitos de uma string (remove máscara, espaços e qualquer outro caractere). */
export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/** Valida um CNPJ (com ou sem máscara). Rejeita sequência de dígitos iguais. */
export function isValidCnpj(value: string): boolean {
  const digits = onlyDigits(value);
  if (digits.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(digits)) return false;
  const calc = (base: string, weights: number[]): number => {
    let sum = 0;
    for (let i = 0; i < base.length; i++) sum += Number(base[i]) * weights[i];
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  const d1 = calc(digits.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  if (d1 !== Number(digits[12])) return false;
  const d2 = calc(digits.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d2 === Number(digits[13]);
}

/** Formata como 00.000.000/0001-00. Devolve a entrada se não tiver 14 dígitos. */
export function formatCnpj(value: string): string {
  const digits = onlyDigits(value);
  if (digits.length !== 14) return value;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

/** Valida um CPF (11 dígitos, Módulo 11) — usado como chave Pix. */
export function isValidCpf(value: string): boolean {
  const digits = onlyDigits(value);
  if (digits.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false;
  const calc = (base: string, start: number): number => {
    let sum = 0;
    for (let i = 0; i < base.length; i++) sum += Number(base[i]) * (start - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  const d1 = calc(digits.slice(0, 9), 10);
  if (d1 !== Number(digits[9])) return false;
  const d2 = calc(digits.slice(0, 10), 11);
  return d2 === Number(digits[10]);
}
