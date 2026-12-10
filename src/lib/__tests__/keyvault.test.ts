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

  it('senha curta é recusada', async () => {
    const res = await createVault('curta');
    expect(res.ok).toBe(false);
    expect(vaultExists()).toBe(false);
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
