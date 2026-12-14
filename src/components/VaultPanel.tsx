// VaultPanel.tsx — o cofre da chave privada da loja (criar / desbloquear / bloquear / girar).
//
// A senha da loja nunca sai desta tela: ela vai só para a memória da sessão
// (keyvault.ts) e nunca é persistida, logada ou enviada a lugar nenhum.
// Sem o cofre desbloqueado, a loja não assina pedido nenhum — e sem senha
// não há como assinar. A chave PÚBLICA (não é segredo) aparece com a
// impressão digital, para a loja reconhecer a chave dela.
import { useEffect, useState } from 'react';
import { createVault, getStoredPublicKey, lockVault, rotateVault, unlockVault, vaultExists } from '../lib/keyvault';
import { publicKeyFingerprint } from '../lib/signing';
import { ghostBtn, inputClass, primaryBtn } from './ui';

export default function VaultPanel({ onChange }: { onChange: () => void }) {
  const [passphrase, setPassphrase] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [rotating, setRotating] = useState(false);

  const exists = vaultExists();
  const pub = getStoredPublicKey();
  const [fingerprint, setFingerprint] = useState('');
  useEffect(() => {
    let cancelled = false;
    if (pub) {
      void publicKeyFingerprint(pub).then((fp) => {
        if (!cancelled) setFingerprint(fp);
      });
    }
    return () => {
      cancelled = true;
    };
    // pub muda quando o cofre é criado/girado (onChange força re-render).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.x, pub?.y]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setStatus('');
    if (!exists) {
      if (passphrase !== confirm) {
        setError('A senha e a confirmação não são iguais.');
        return;
      }
      const res = await createVault(passphrase);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setUnlocked(true);
      setStatus('Cofre criado e desbloqueado. Guarde a senha: sem ela não dá para assinar pedidos.');
      setPassphrase('');
      setConfirm('');
      onChange();
      return;
    }
    if (rotating) {
      if (passphrase !== confirm) {
        setError('A senha e a confirmação não são iguais.');
        return;
      }
      const res = await rotateVault(passphrase);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setUnlocked(true);
      setRotating(false);
      setStatus('Chave girada: todos os links antigos deixaram de validar. Gere os links de novo antes de compartilhar.');
      setPassphrase('');
      setConfirm('');
      onChange();
      return;
    }
    const res = await unlockVault(passphrase);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setUnlocked(true);
    setStatus('Cofre desbloqueado nesta sessão.');
    setPassphrase('');
    onChange();
  }

  function doLock() {
    lockVault();
    setUnlocked(false);
    setStatus('Cofre bloqueado — a chave privada saiu da memória.');
    onChange();
  }

  return (
    <div>
      <h2 className="text-base font-bold text-seal-900">Chave da loja (cofre)</h2>
      {pub ? (
        <div className="mt-1 text-sm text-ink-soft">
          <p>
            Fingerprint da chave da loja:{' '}
            <span className="font-mono font-semibold break-all">{fingerprint || 'calculando…'}</span>
          </p>
          <p className="mt-1 text-xs leading-relaxed">
            <strong>Publique este fingerprint no canal oficial da loja</strong> (site, perfil
            oficial, nota do pedido). É ele que o cliente confere na página do link para
            confirmar que o pedido é da sua loja: a assinatura sozinha prova que os dados não
            foram alterados, mas um golpista com chave própria também assina — só o fingerprint
            publicado por você separa a sua chave da dele. O fingerprint não é segredo.
          </p>
        </div>
      ) : null}
      <p className="mt-1 text-xs leading-relaxed text-ink-soft">
        A chave privada é cifrada com a senha da loja e guardada só como texto cifrado. Sem a
        senha, ninguém assina pedido — nem quem copiar os dados do navegador. Ao fechar a aba,
        o cofre bloqueia sozinho.
      </p>
      {unlocked && !rotating ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-seal-100 px-3 py-1 text-xs font-bold text-seal-900">
            Cofre desbloqueado
          </span>
          <button type="button" className={ghostBtn} onClick={doLock}>
            Bloquear
          </button>
          <button type="button" className={ghostBtn} onClick={() => setRotating(true)}>
            Girar a chave
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-3 space-y-2">
          {/*
            Campo de usuário OCULTO: o Chrome exige um campo de usuário no
            mesmo formulário que o campo de senha — sem ele, emite o aviso
            "[DOM] Password forms should have (optionally hidden) username
            fields" no console e quebra o A39 (console silencioso). O campo
            é oculto pelo atributo `hidden` (sem `style` inline, que a CSP
            bloquearia) e não entra na navegação por teclado. O valor é a
            identificação da loja — não é dado pessoal nem segredo.
          */}
          <input
            type="text"
            name="username"
            autoComplete="username"
            value="loja"
            readOnly
            hidden
            aria-hidden="true"
            tabIndex={-1}
          />
          <label className="block max-w-sm">
            <span className="block text-sm font-semibold">
              {!exists ? 'Crie a senha da loja' : rotating ? 'Nova senha da loja' : 'Senha da loja'}
            </span>
            <input
              className={`${inputClass} mt-1`}
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              autoComplete="new-password"
              placeholder="Mínimo 12 caracteres"
            />
          </label>
          {(!exists || rotating) ? (
            <label className="block max-w-sm">
              <span className="block text-sm font-semibold">Confirme a senha</span>
              <input
                className={`${inputClass} mt-1`}
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                placeholder="Digite a senha de novo"
              />
            </label>
          ) : null}
          {error ? (
            <p className="text-xs font-semibold text-alert-700" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={primaryBtn}>
              {!exists ? 'Criar cofre' : rotating ? 'Girar a chave' : 'Desbloquear'}
            </button>
            {rotating ? (
              <button type="button" className={ghostBtn} onClick={() => { setRotating(false); setPassphrase(''); setConfirm(''); setError(''); }}>
                Cancelar
              </button>
            ) : null}
          </div>
          {!exists ? (
            <p className="text-xs text-ink-faint">
              A senha protege a chave privada da loja. Se esquecer a senha, o cofre não abre
              mais — será preciso criar outro (e os links antigos deixam de validar).
            </p>
          ) : null}
        </form>
      )}
      {rotating && unlocked ? (
        <p className="mt-2 text-xs font-semibold text-alert-700">
          Girar a chave invalida TODOS os links já compartilhados. Confirme com a nova senha abaixo.
        </p>
      ) : null}
      {status ? (
        <p className="mt-2 text-xs font-semibold text-seal-800" role="status">
          {status}
        </p>
      ) : null}
    </div>
  );
}
