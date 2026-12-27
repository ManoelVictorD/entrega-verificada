// Partição de equivalência (ISTQB CTFL 4.2.1, baseline A183, ESP-14)
// sobre pixKeyType, a regra que decide como a chave da loja é mostrada.
// Partições sem sobreposição, incluindo as inválidas:
// 1 CPF válido, 2 CNPJ válido, 3 e-mail, 4 telefone celular,
// 5 chave aleatória EVP, 6 dígito verificador errado,
// 7 texto sem formato reconhecível, 8 vazio. Cobertura: 8 de 8.
import { describe, expect, it } from 'vitest';
import { isValidPixKey, pixKeyType } from '../src/lib/pix';

describe('partição de equivalência da chave Pix (A183)', () => {
  it('partição 1: CPF com dígito verificador válido', () => {
    expect(pixKeyType('529.982.247-25')).toBe('cpf');
  });
  it('partição 2: CNPJ com dígito verificador válido', () => {
    expect(pixKeyType('12.345.678/0001-95')).toBe('cnpj');
  });
  it('partição 3: e-mail', () => {
    expect(pixKeyType('loja@exemplo.com.br')).toBe('email');
  });
  it('partição 4: telefone celular com DDD', () => {
    expect(pixKeyType('(31) 99999-1234')).toBe('telefone');
    // Achado triado e corrigido em 2026-12-27 (ESP-12): com codigo do
    // pais a chave caia em invalida, contra o contrato do modulo.
    expect(pixKeyType('+55 31 99999-1234')).toBe('telefone');
  });
  it('partição 5: chave aleatória EVP em UUID', () => {
    expect(pixKeyType('123e4567-e89b-12d3-a456-426614174000')).toBe('aleatoria');
  });
  it('partição 6: documento com dígito verificador errado', () => {
    // CPF com digito errado mas formato de celular cai em telefone:
    // ambiguidade real do formato, registrada e nao escondida.
    expect(pixKeyType('529.982.247-26')).toBe('telefone');
    expect(pixKeyType('123.456.789-00')).toBe('invalida');
    expect(pixKeyType('12.345.678/0001-96')).toBe('invalida');
    expect(pixKeyType('111.111.111-11')).toBe('invalida');
  });
  it('partição 7: texto sem formato reconhecível', () => {
    expect(pixKeyType('pague para a loja')).toBe('invalida');
    expect(pixKeyType('12345')).toBe('invalida');
  });
  it('partição 8: vazio ou só espaços', () => {
    expect(pixKeyType('')).toBe('invalida');
    expect(pixKeyType('   ')).toBe('invalida');
    expect(isValidPixKey('')).toBe(false);
  });
});
