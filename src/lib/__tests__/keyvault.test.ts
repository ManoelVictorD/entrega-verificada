// keyvault.ts — o cofre: a privada nunca fica em texto claro no
// localStorage, a senha errada não desbloqueia e o bloqueio apaga a chave
// da memória. (É o teste que fecha o alerta CodeQL
// js/clear-text-storage-of-sensitive-data.)
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createVault, getStoredPublicKey, getUnlockedPrivateKey, isVaultUnlocked,
  lockVault, rotateVault, unlockVault, vaultExists,
} from '../keyvault';
import { signMessage } from '../signing';

beforeEach(() => {
  localStorage.clear();
  lockVault();
});

describe('cofre da chave privada (keyvault)', () => {
  it('cria o cofre e desbloqueia nesta sessão', async () => {
    expect(vaultExists()).toBe(false);
    const res = await createVault('senha-forte-123');
    expect(res.ok).toBe(true);
    expect(vaultExists()).toBe(true);
    expect(isVaultUnlocked()).toBe(true);
    expect(getUnlockedPrivateKey()).not.toBeNull();
    expect(getStoredPublicKey()).not.toBeNull();
  });

  it('não guarda a chave privada em texto claro no localStorage', async () => {
    await createVault('senha-forte-123');
    const raw = localStorage.getItem('entrega-verificada:vault:v2') ?? '';
    // Nada de PKCS#8, JWK com parâmetro privado "d", nem "PRIVATE KEY".
    expect(raw).not.toContain('PRIVATE KEY');
    expect(raw).not.toContain('"d"');
    expect(raw).not.toContain('senha-forte-123');
    const record = JSON.parse(raw) as Record<string, unknown>;
    expect(typeof record.salt).toBe('string');
    expect(typeof record.iv).toBe('string');
    expect(typeof record.data).toBe('string');
    expect(record.pub).toBeDefined();
  });

  it('senha errada não desbloqueia; senha certa desbloqueia e a chave assina', async () => {
    const created = await createVault('senha-forte-123');
    if (!created.ok) throw new Error('cofre não criado');
    lockVault();
    expect(isVaultUnlocked()).toBe(false);
    const wrong = await unlockVault('senha-errada-456');
    expect(wrong.ok).toBe(false);
    expect(isVaultUnlocked()).toBe(false);
    const right = await unlockVault('senha-forte-123');
    expect(right.ok).toBe(true);
    expect(isVaultUnlocked()).toBe(true);
    const privateKey = getUnlockedPrivateKey();
    const sig = await signMessage(privateKey!, 'mensagem de teste');
    expect(sig).toMatch(/^[A-Za-z0-9_-]{86,88}$/);
    // A chave desbloqueada é a mesma que foi criada (a pública bate).
    expect(getStoredPublicKey()).toEqual(created.pub);
  });

  it('bloquear apaga a chave privada da memória', async () => {
    await createVault('senha-forte-123');
    expect(isVaultUnlocked()).toBe(true);
    lockVault();
    expect(isVaultUnlocked()).toBe(false);
    expect(getUnlockedPrivateKey()).toBeNull();
  });

  it('senha curta é recusada (mínimo 12, auditoria 14/12)', async () => {
    expect((await createVault('curta')).ok).toBe(false);
    expect((await createVault('onze-chars!')).ok).toBe(false); // 11 caracteres
    expect(vaultExists()).toBe(false);
  });

  it('cofre novo grava v3 com PBKDF2 de 600.000 iterações', async () => {
    await createVault('senha-forte-123');
    const record = JSON.parse(localStorage.getItem('entrega-verificada:vault:v2') ?? '{}');
    expect(record.v).toBe(3);
    expect(record.iterations).toBe(600_000);
  });

  it('migra cofre legado v2 (100k) para v3 (600k) no desbloqueio', async () => {
    // Monta um cofre v2 como o app antigo gravava.
    const { generateKeyPair, exportPublicKey } = await import('../signing');
    const kp = await generateKeyPair();
    const pub = await exportPublicKey(kp.publicKey);
    const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', kp.privateKey));
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const baseKey = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode('senha-antiga-8'), 'PBKDF2', false, ['deriveKey'],
    );
    const cipherKey = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' },
      baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt'],
    );
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cipherKey, pkcs8));
    const b64 = (b: Uint8Array) =>
      btoa(String.fromCharCode(...b)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
    localStorage.setItem(
      'entrega-verificada:vault:v2',
      JSON.stringify({ v: 2, salt: b64(salt), iv: b64(iv), data: b64(data), pub }),
    );
    // Senha errada não migra nem desbloqueia.
    expect((await unlockVault('senha-errada-456')).ok).toBe(false);
    expect(JSON.parse(localStorage.getItem('entrega-verificada:vault:v2') ?? '{}').v).toBe(2);
    // Senha certa (mesmo curta, do cofre antigo) desbloqueia e migra.
    const res = await unlockVault('senha-antiga-8');
    expect(res.ok).toBe(true);
    const migrated = JSON.parse(localStorage.getItem('entrega-verificada:vault:v2') ?? '{}');
    expect(migrated.v).toBe(3);
    expect(migrated.iterations).toBe(600_000);
    expect(migrated.pub).toEqual(pub);
    // E o cofre migrado reabre com a mesma senha.
    lockVault();
    expect((await unlockVault('senha-antiga-8')).ok).toBe(true);
  });

  it('girar a chave troca a pública e invalida a antiga', async () => {
    const created = await createVault('senha-forte-123');
    if (!created.ok) throw new Error('cofre não criado');
    const oldPub = created.pub;
    const rotated = await rotateVault('outra-senha-789');
    expect(rotated.ok).toBe(true);
    if (!rotated.ok) throw new Error('rotação falhou');
    expect(rotated.pub).not.toEqual(oldPub);
    expect(isVaultUnlocked()).toBe(true);
    // A senha antiga não abre o cofre novo.
    lockVault();
    const oldPass = await unlockVault('senha-forte-123');
    expect(oldPass.ok).toBe(false);
    const newPass = await unlockVault('outra-senha-789');
    expect(newPass.ok).toBe(true);
  });
});
