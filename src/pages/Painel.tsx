// Painel.tsx — painel da loja: pedidos, status, links e a chave HMAC.
import { useState } from 'react';
import { getStoreSecret, rotateStoreSecret, seedDemoOrders } from '../lib/store';
import {
  canTransition, formatBrl, formatDatePt, nextStatus, signOrder, whatsappMessage,
  STATUS_LABELS, type Order,
} from '../lib/orders';
import { formatCnpj } from '../lib/cnpj';
import { maskPixKey } from '../lib/pix';
import { Card, SectionTitle, ghostBtn, primaryBtn } from '../components/ui';
import { routeHref } from '../App';
import type { StoreProfile } from '../lib/store';

function verifyUrl(order: Order): string {
  const sig = signOrder(getStoreSecret(), order);
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/verificar?pid=${encodeURIComponent(order.id)}&sig=${sig}`;
}

export default function Painel({
  orders, onChange, profile,
}: {
  orders: Order[];
  onChange: (next: Order[]) => void;
  profile: StoreProfile | null;
}) {
  const [copied, setCopied] = useState('');
  const [rotated, setRotated] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);

  const delivered = orders.filter((o) => o.status === 'entregue').length;
  const inTransit = orders.filter((o) => o.status !== 'entregue').length;

  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(''), 2500);
    } catch {
      setCopied('erro');
      window.setTimeout(() => setCopied(''), 2500);
    }
  }

  function advance(order: Order) {
    const next = nextStatus(order.status);
    if (!next) return;
    onChange(orders.map((o) => (o.id === order.id ? { ...o, status: next } : o)));
  }

  function remove(order: Order) {
    onChange(orders.filter((o) => o.id !== order.id));
  }

  function restoreDemo() {
    const demo = seedDemoOrders();
    const merged = [...orders];
    for (const d of demo) if (!merged.some((o) => o.id === d.id)) merged.push(d);
    onChange(merged);
  }

  function doRotate() {
    rotateStoreSecret();
    setRotated(true);
    setConfirmRotate(false);
    window.setTimeout(() => setRotated(false), 6000);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-seal-900">Painel da loja</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-soft">
          Crie o pedido, gere o link com o selo de autenticidade e compartilhe no WhatsApp.
          O cliente abre o link e confere — marca, CNPJ, rastreio e chave Pix — antes de pagar
          qualquer coisa.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-semibold tracking-wide text-ink-faint uppercase">Pedidos</p>
          <p className="font-display mt-1 text-3xl font-bold text-seal-900">{orders.length}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold tracking-wide text-ink-faint uppercase">A caminho</p>
          <p className="font-display mt-1 text-3xl font-bold text-seal-900">{inTransit}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold tracking-wide text-ink-faint uppercase">Entregues</p>
          <p className="font-display mt-1 text-3xl font-bold text-seal-900">{delivered}</p>
        </Card>
      </div>

      <Card>
        <h2 className="text-base font-bold text-seal-900">Sua loja</h2>
        {profile ? (
          <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-ink-faint">Nome</dt>
              <dd className="font-semibold">{profile.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">CNPJ</dt>
              <dd className="font-semibold">{formatCnpj(profile.cnpj)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-faint">Chave Pix</dt>
              <dd className="font-semibold">{maskPixKey(profile.pixKey)}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 text-sm text-ink-soft">
            Nenhum dado da loja salvo ainda — preencha na tela{' '}
            <a className="font-semibold text-seal-800 underline" href="#/criar">Criar pedido</a>{' '}
            e ele fica guardado neste navegador.
          </p>
        )}
        <div className="mt-4 border-t border-seal-900/10 pt-3 text-xs leading-relaxed text-ink-soft">
          <p>
            <strong className="text-ink">Chave de assinatura (HMAC):</strong> gerada neste
            navegador e guardada só aqui. É ela que assina cada link — quem não tem a chave não
            consegue forjar um selo válido.
          </p>
          {rotated ? (
            <p className="mt-2 font-semibold text-alert-700" role="status">
              Chave girada: todos os links antigos deixaram de validar. Gere os links de novo
              antes de compartilhar.
            </p>
          ) : null}
          {confirmRotate ? (
            <p className="mt-2">
              Girar a chave invalida TODOS os links já compartilhados. Tem certeza?{' '}
              <button type="button" className={primaryBtn} onClick={doRotate}>
                Sim, girar a chave
              </button>{' '}
              <button type="button" className={ghostBtn} onClick={() => setConfirmRotate(false)}>
                Cancelar
              </button>
            </p>
          ) : (
            <button type="button" className={`${ghostBtn} mt-2`} onClick={() => setConfirmRotate(true)}>
              Girar a chave de assinatura
            </button>
          )}
        </div>
      </Card>

      <div>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <SectionTitle>Pedidos</SectionTitle>
          <a href="#/criar" className={`${primaryBtn} ml-auto`}>
            + Novo pedido
          </a>
          <button type="button" className={ghostBtn} onClick={restoreDemo}>
            Restaurar demonstração
          </button>
        </div>
        {orders.length === 0 ? (
          <Card>
            <p className="text-sm text-ink-soft">
              Nenhum pedido ainda. Crie o primeiro na tela{' '}
              <a className="font-semibold text-seal-800 underline" href="#/criar">Criar pedido</a>{' '}
              ou restaure a demonstração para ver como fica.
            </p>
          </Card>
        ) : (
          <ul className="space-y-4">
            {orders.map((order) => {
              const url = verifyUrl(order);
              const next = nextStatus(order.status);
              return (
                <li key={order.id}>
                  <Card>
                    <div className="flex flex-wrap items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-lg leading-snug font-bold text-seal-900">
                          {order.product}
                        </p>
                        <p className="text-sm text-ink-soft">
                          {order.customerName} · {formatBrl(order.valueCents)} ·{' '}
                          {formatDatePt(order.createdAt)}
                        </p>
                        <p className="mt-1 text-xs text-ink-faint">
                          Pedido {order.id} · Rastreio {order.trackingCode} ·{' '}
                          {order.storeName} · CNPJ {formatCnpj(order.storeCnpj)}
                        </p>
                      </div>
                      <span
                        className={
                          order.status === 'entregue'
                            ? 'rounded-full bg-seal-100 px-3 py-1 text-xs font-bold text-seal-900'
                            : 'rounded-full bg-gold-100 px-3 py-1 text-xs font-bold text-gold-700'
                        }
                      >
                        {STATUS_LABELS[order.status]}
                      </span>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <a
                        className={primaryBtn}
                        href={routeHref({ name: 'verificar', pid: order.id, sig: signOrder(getStoreSecret(), order) })}
                      >
                        Ver página do cliente
                      </a>
                      <button type="button" className={ghostBtn} onClick={() => copy(url, `link-${order.id}`)}>
                        {copied === `link-${order.id}` ? 'Link copiado!' : 'Copiar link verificado'}
                      </button>
                      <button
                        type="button"
                        className={ghostBtn}
                        onClick={() => copy(whatsappMessage(order, url), `zap-${order.id}`)}
                      >
                        {copied === `zap-${order.id}` ? 'Mensagem copiada!' : 'Copiar mensagem do WhatsApp'}
                      </button>
                      {next && canTransition(order.status, next) ? (
                        <button type="button" className={ghostBtn} onClick={() => advance(order)}>
                          Avançar: {STATUS_LABELS[next]}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="rounded-full border border-alert-700/40 px-4 py-2 text-sm font-semibold text-alert-700 hover:bg-alert-50"
                        onClick={() => remove(order)}
                      >
                        Excluir
                      </button>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
