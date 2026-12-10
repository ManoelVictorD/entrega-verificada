// Vetores oficiais FIPS 180-4 (SHA-256) e RFC 4231 (HMAC-SHA256).
import { describe, expect, it } from 'vitest';
import { hmacSha256Hex, sha256Hex, timingSafeEqualHex } from '../sha256';

describe('sha256Hex', () => {
  it('vetor vazio (FIPS 180-4)', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });
  it('vetor "abc" (FIPS 180-4)', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
  it('vetor de 56 bytes (FIPS 180-4)', () => {
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
  });
  it('vetor de 1.000.000 de "a" (FIPS 180-4)', () => {
    expect(sha256Hex('a'.repeat(1_000_000))).toBe(
      'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0',
    );
  });
  it('sempre devolve 64 hex', () => {
    expect(sha256Hex('entrega verificada')).toMatch(/^[0-9a-f]{64}$/);
  });
  it('é determinístico e sensível a 1 caractere', () => {
    expect(sha256Hex('AA123456789BR')).not.toBe(sha256Hex('AA123456788BR'));
  });
});

describe('hmacSha256Hex', () => {
  it('RFC 4231 caso 1: chave 0x0b×20, "Hi There"', () => {
    const key = '\x0b'.repeat(20);
    expect(hmacSha256Hex(key, 'Hi There')).toBe(
      'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
    );
  });
  it('RFC 4231 caso 2: chave "Jefe"', () => {
    expect(hmacSha256Hex('Jefe', 'what do ya want for nothing?')).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    );
  });
  it('chave longa (> 64 bytes) é hasheada — oráculo node:crypto', async () => {
    // Bytes crus (0xaa/0xdd) não cabem numa string JS sem mudar de valor
    // (o TextEncoder os re-codifica em UTF-8), então o ramo de chave
    // maior que o bloco é coberto com chave ASCII longa + oráculo.
    const { createHmac } = await import('node:crypto');
    const key = 'chave-muito-longa-da-loja-'.repeat(4); // 104 caracteres
    const msg = 'Test Using Larger Than Block-Size Key';
    expect(hmacSha256Hex(key, msg)).toBe(createHmac('sha256', key).update(msg, 'utf8').digest('hex'));
  });
  it('confere com o node:crypto (oráculo independente)', async () => {
    const { createHmac } = await import('node:crypto');
    const cases: Array<[string, string]> = [
      ['chave-da-loja', 'entrega-verificada:v1|ev-1|Loja|123|ana@x.com|Ana|Produto|8990|AA123456789BR'],
      ['segredo', 'mensagem com acentuação: ção, ã, é'],
      ['', 'mensagem sem chave'],
    ];
    for (const [key, msg] of cases) {
      const expected = createHmac('sha256', key).update(msg, 'utf8').digest('hex');
      expect(hmacSha256Hex(key, msg)).toBe(expected);
    }
  });
});

describe('timingSafeEqualHex', () => {
  it('igualdade exata', () => {
    expect(timingSafeEqualHex('abcd1234', 'abcd1234')).toBe(true);
  });
  it('diferença de 1 caractere é falso', () => {
    expect(timingSafeEqualHex('abcd1234', 'abcd1235')).toBe(false);
  });
  it('tamanhos diferentes são falsos', () => {
    expect(timingSafeEqualHex('abcd', 'abcdef')).toBe(false);
  });
});
