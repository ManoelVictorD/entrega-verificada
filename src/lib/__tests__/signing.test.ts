// signing.ts — ECDSA P-256: o selo tem que quebrar com qualquer adulteração
// e só a chave certa pode assinar. Testado contra o node:crypto como oráculo
// (a assinatura do app tem que verificar no Node e vice-versa).
import { webcrypto } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  decodePublicKey, encodePublicKey, exportPublicKey, generateKeyPair,
  fingerprintsMatch, importPublicKey, publicKeyFingerprint, signMessage, verifyMessage,
} from '../signing';

const MSG = 'entrega-verificada:v2|ev-20261210-abcd|Papelaria Horizonte|12345678000195|contato@papelariahorizonte.com.br|Ana Souza|Kit papelaria|8990|AA123456789BR';

describe('ECDSA P-256 (signing)', () => {
  it('assina e verifica o mesmo par de chaves', async () => {
    const kp = await generateKeyPair();
    const sig = await signMessage(kp.privateKey, MSG);
    expect(sig).toMatch(/^[A-Za-z0-9_-]{86,88}$/);
    const pub = await exportPublicKey(kp.publicKey);
    const imported = await importPublicKey(pub);
    expect(imported).not.toBeNull();
    expect(await verifyMessage(imported!, sig, MSG)).toBe(true);
  });

  it('mensagem alterada (1 caractere) invalida a assinatura', async () => {
    const kp = await generateKeyPair();
    const sig = await signMessage(kp.privateKey, MSG);
    const pub = await importPublicKey(await exportPublicKey(kp.publicKey));
    expect(await verifyMessage(pub!, sig, `${MSG}x`)).toBe(false);
    expect(await verifyMessage(pub!, sig, MSG.replace('8990', '8991'))).toBe(false);
  });

  it('assinatura de outra chave não verifica', async () => {
    const a = await generateKeyPair();
    const b = await generateKeyPair();
    const sig = await signMessage(a.privateKey, MSG);
    const pubB = await importPublicKey(await exportPublicKey(b.publicKey));
    expect(await verifyMessage(pubB!, sig, MSG)).toBe(false);
  });

  it('assinatura malformada ou ausente não verifica (fail-closed)', async () => {
    const kp = await generateKeyPair();
    const pub = await importPublicKey(await exportPublicKey(kp.publicKey));
    for (const bad of ['', 'abc', 'A'.repeat(88), '!!!!', 'O79HGp-AqKhIryCbqZG8QTOtJ8DWDiiuOS3MAm5403OZvGhIhVaA7VAN0okw0l2E3F5Pe0sMNWxJTjDulyv91']) {
      expect(await verifyMessage(pub!, bad, MSG)).toBe(false);
    }
  });

  it('chave pública codifica/decodifica sem perda (parâmetro do link)', async () => {
    const kp = await generateKeyPair();
    const pub = await exportPublicKey(kp.publicKey);
    const param = encodePublicKey(pub);
    expect(param.length).toBeLessThan(256);
    const decoded = decodePublicKey(param);
    expect(decoded).toEqual(pub);
    expect(decodePublicKey('')).toBeNull();
    expect(decodePublicKey('não-base64!')).toBeNull();
    expect(decodePublicKey(encodePublicKey({ x: 'a', y: 'b' }))).toBeNull();
  });

  it('oráculo node:crypto: assinar no Node verifica no app e vice-versa', async () => {
    const nodeKp = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const nodeSig = await webcrypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' }, nodeKp.privateKey, new TextEncoder().encode(MSG),
    );
    const nodePubJwk = await webcrypto.subtle.exportKey('jwk', nodeKp.publicKey);
    const appPub = await importPublicKey({ x: nodePubJwk.x!, y: nodePubJwk.y! });
    const b64 = Buffer.from(nodeSig).toString('base64url');
    expect(await verifyMessage(appPub!, b64, MSG)).toBe(true);

    const appKp = await generateKeyPair();
    const appSig = await signMessage(appKp.privateKey, MSG);
    const appPubJwk = await webcrypto.subtle.exportKey('jwk', appKp.publicKey);
    const nodePub = await webcrypto.subtle.importKey(
      'jwk', appPubJwk, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify'],
    );
    const sigBytes = Buffer.from(appSig, 'base64url');
    expect(sigBytes.length).toBe(64);
    expect(await webcrypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' }, nodePub, sigBytes, new TextEncoder().encode(MSG),
    )).toBe(true);
  });

  it('fingerprint é o SHA-256 completo, estável e distinto por chave (auditoria 14/12)', async () => {
    const kp = await generateKeyPair();
    const outra = await generateKeyPair();
    const pub = await exportPublicKey(kp.publicKey);
    const fp = await publicKeyFingerprint(pub);
    // Hash inteiro (64 hex agrupados), não trecho curto forjável.
    expect(fp.replaceAll(' ', '')).toMatch(/^[0-9A-F]{64}$/);
    expect(await publicKeyFingerprint(pub)).toBe(fp);
    expect(await publicKeyFingerprint(await exportPublicKey(outra.publicKey))).not.toBe(fp);
  });

  it('fingerprintsMatch só aceita o hash inteiro idêntico (mutação onda 10)', async () => {
    const kp = await generateKeyPair();
    const fp = await publicKeyFingerprint(await exportPublicKey(kp.publicKey));
    expect(fingerprintsMatch(fp, fp)).toBe(true);
    expect(fingerprintsMatch(fp.toLowerCase().replaceAll(' ', ''), fp)).toBe(true);
    // Hash completo de outra chave (64 hex) NÃO confirma a loja.
    expect(fingerprintsMatch('A'.repeat(64), fp)).toBe(false);
    expect(fingerprintsMatch(fp.slice(0, 20), fp)).toBe(false);
    expect(fingerprintsMatch('', fp)).toBe(false);
  });
});
