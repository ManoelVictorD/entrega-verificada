// fuzz-pix.ts — fuzzing da validação de chave Pix e CNPJ/CPF (A46, baseline v2.9).
//
// Entrada NÃO CONFIÁVEL: qualquer string digitada ou colada como chave Pix
// ou documento. A propriedade prova que os validadores nunca lançam exceção
// e que tipo detectado, máscara e formatação são coerentes entre si.
// Erros de validação documentados: chave/documento fora do formato devolve
// 'invalida'/false — nunca exceção.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { formatCnpj, isValidCnpj, isValidCpf, onlyDigits } from '../src/lib/cnpj';
import { isValidPixKey, maskPixKey, pixKeyType } from '../src/lib/pix';

const RUNS = Number(
  (
    globalThis as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process?.env?.['FUZZ_RUNS'] ?? 1000,
);

const PIX_TYPES = ['cpf', 'cnpj', 'email', 'telefone', 'aleatoria', 'invalida'] as const;

describe('fuzzing da chave Pix e documentos (A46)', () => {
  it('validadores nunca lançam e tipo/máscara/formato são coerentes', () => {
    fc.assert(
      fc.property(fc.string(), (key) => {
        const type = pixKeyType(key);
        expect(PIX_TYPES).toContain(type);
        expect(isValidPixKey(key)).toBe(type !== 'invalida');
        const masked = maskPixKey(key);
        if (type === 'invalida') {
          expect(masked).toBe('chave inválida');
        } else {
          expect(masked.length).toBeGreaterThan(0);
          expect(masked).toContain('*');
        }
        expect(onlyDigits(key)).toMatch(/^[0-9]*$/);
        if (isValidCnpj(key)) {
          const formatted = formatCnpj(key);
          expect(formatted).toMatch(/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/);
          expect(isValidCnpj(formatted)).toBe(true);
        }
        if (isValidCpf(key)) {
          expect(onlyDigits(key)).toHaveLength(11);
        }
      }),
      { numRuns: RUNS },
    );
  });
});
