import { describe, expect, it } from 'vitest';
import { formatCnpj, isValidCnpj, isValidCpf, onlyDigits } from '../cnpj';
import { isValidPixKey, maskPixKey, pixKeyType } from '../pix';
import { isValidTrackingCode, normalizeTrackingCode, trackingTimeline } from '../tracking';

describe('CNPJ', () => {
  it('aceita CNPJ válido com e sem máscara', () => {
    expect(isValidCnpj('12.345.678/0001-95')).toBe(true);
    expect(isValidCnpj('12345678000195')).toBe(true);
  });
  it('rejeita dígito verificador errado', () => {
    expect(isValidCnpj('12.345.678/0001-96')).toBe(false);
  });
  it('rejeita sequência de dígitos iguais', () => {
    expect(isValidCnpj('11.111.111/1111-11')).toBe(false);
  });
  it('rejeita tamanho errado', () => {
    expect(isValidCnpj('12345678')).toBe(false);
    expect(isValidCnpj('')).toBe(false);
  });
  it('formata como 00.000.000/0001-00', () => {
    expect(formatCnpj('12345678000195')).toBe('12.345.678/0001-95');
  });
  it('onlyDigits remove máscara', () => {
    expect(onlyDigits('12.345.678/0001-95')).toBe('12345678000195');
  });
});

describe('CPF (chave Pix)', () => {
  it('aceita CPF válido', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
  });
  it('rejeita CPF inválido', () => {
    expect(isValidCpf('529.982.247-26')).toBe(false);
    expect(isValidCpf('111.111.111-11')).toBe(false);
  });
});

describe('chave Pix', () => {
  it('detecta cada tipo válido', () => {
    expect(pixKeyType('529.982.247-25')).toBe('cpf');
    expect(pixKeyType('12.345.678/0001-95')).toBe('cnpj');
    expect(pixKeyType('loja@exemplo.com.br')).toBe('email');
    expect(pixKeyType('(31) 99999-1234')).toBe('telefone');
    expect(pixKeyType('123e4567-e89b-12d3-a456-426614174000')).toBe('aleatoria');
  });
  it('rejeita chave sem formato válido', () => {
    expect(isValidPixKey('não é chave')).toBe(false);
    expect(isValidPixKey('123')).toBe(false);
    expect(isValidPixKey('')).toBe(false);
  });
  it('rejeita CPF com dígito errado como chave', () => {
    expect(isValidPixKey('111.222.333-44')).toBe(false);
  });
  it('mascara sem expor a chave inteira', () => {
    expect(maskPixKey('529.982.247-25')).toBe('***.982.***-25');
    expect(maskPixKey('loja@exemplo.com.br')).toBe('lo***@exemplo.com.br');
    expect(maskPixKey('(31) 99999-1234')).toBe('(31) *****1234');
    const masked = maskPixKey('123e4567-e89b-12d3-a456-426614174000');
    expect(masked).toContain('123e4567');
    expect(masked).not.toContain('426614174000');
  });
});

describe('código de rastreio', () => {
  it('aceita o formato S10 dos Correios', () => {
    expect(isValidTrackingCode('AA123456789BR')).toBe(true);
    expect(isValidTrackingCode('aa123456789br')).toBe(true);
    expect(isValidTrackingCode(' BR987654321BR ')).toBe(true);
  });
  it('rejeita formatos inválidos', () => {
    expect(isValidTrackingCode('AA12345678BR')).toBe(false); // 8 dígitos
    expect(isValidTrackingCode('A1123456789BR')).toBe(false); // começa com número
    expect(isValidTrackingCode('AA123456789US')).toBe(true); // outro país: formato válido
    expect(isValidTrackingCode('')).toBe(false);
  });
  it('normaliza para maiúsculas', () => {
    expect(normalizeTrackingCode(' aa123456789br ')).toBe('AA123456789BR');
  });
  it('linha do tempo é determinística para o mesmo pedido', () => {
    const created = '2026-12-09T10:00:00.000Z';
    const a = trackingTimeline('AA123456789BR', created, 2);
    const b = trackingTimeline('AA123456789BR', created, 2);
    expect(a).toEqual(b);
    expect(a).toHaveLength(5);
    expect(a.filter((e) => e.done)).toHaveLength(3);
    expect(a[4].done).toBe(false);
  });
  it('código diferente muda o hub (determinístico)', () => {
    const a = trackingTimeline('AA123456789BR', '2026-12-09T10:00:00.000Z', 4);
    const b = trackingTimeline('ZZ999999999BR', '2026-12-09T10:00:00.000Z', 4);
    expect(a[1].place).not.toBe(b[1].place);
    expect(a.every((e) => e.done)).toBe(true);
  });
});
