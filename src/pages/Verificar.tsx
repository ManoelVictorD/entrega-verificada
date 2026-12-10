// Verificar.tsx — a página pública de verificação do pedido (o que o cliente vê).
//
// O cliente abre o link do WhatsApp e confere, nesta ordem: o selo (a
// assinatura ECDSA bate com a chave pública do link?), a loja (nome + CNPJ),
// o rastreio oficial e a chave Pix verificada (mascarada). Se a assinatura
// não bater, a página
// mostra o ALERTA em vez do selo — e diz exatamente o que fazer.
import { useEffect, useMemo, useState } from 'react';
import { loadOrders } from '../lib/store';
import { formatBrl, formatDatePt, formatDateTimePt, verifyOrderSignature, STATUS_INDEX, STATUS_LABELS } from '../lib/orders';
import { formatCnpj } from '../lib/cnpj';
import { maskPixKey, pixKeyType, pixKeyTypeLabel } from '../lib/pix';
import { officialTrackingUrl, trackingTimeline } from '../lib/tracking';
import { Card, Seal, SectionTitle } from '../components/ui';

export default function Verificar({ pid, sig, pub }: { pid: string; sig: string; pub: string }) {
  // O pedido é dado local (localStorage, síncrono); a verificação é
  // assíncrona (WebCrypto) e usa SÓ a chave pública do link: nenhum segredo
  // existe no navegador do cliente (ECDSA, ver signing.ts).
  const order = useMemo(() => loadOrders().find((o) => o.id === pid), [pid]);
  const [valid, setValid] = useState<boolean | null>(null);

  useEffect(() => {
    if (!order) return;
    let cancelled = false;
    void verifyOrderSignature(pub, order, sig).then((ok) => {
      if (!cancelled) setValid(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [order, sig, pub]);

  if (!pid || !sig || !pub) {
    return (
      <Card>
        <h1 className="font-display text-2xl font-bold text-seal-900">Link incompleto</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Este link não tem o código do pedido nem a assinatura de verificação. Peça à loja o
          link completo da página de entrega verificada — o link certo sempre vem com o selo.
        </p>
        <p className="mt-3">
          <a className="font-semibold text-seal-800 underline" href="#/link">
            Ou cole o link suspeito no verificador de link
          </a>
        </p>
      </Card>
    );
  }

  if (!order) {
    return (
      <Card>
        <h1 className="font-display text-2xl font-bold text-alert-700">Pedido não encontrado</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Não encontramos o pedido <strong>{pid}</strong> neste aparelho. Na demonstração, os
          pedidos ficam guardados no navegador da loja — por isso o link só abre no aparelho
          onde o pedido foi criado. Na versão com servidor, a consulta é feita no banco da
          loja e o link abre em qualquer aparelho.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Se você recebeu este link por mensagem e não conhece a loja, não pague nada: confira
          com a loja por outro canal (telefone ou site oficial) antes de qualquer pagamento.
        </p>
      </Card>
    );
  }

  if (valid === null) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 text-center">
        <p className="text-sm text-ink-soft">Verificando a assinatura do pedido…</p>
      </div>
    );
  }

  const timeline = trackingTimeline(order.trackingCode, order.createdAt, STATUS_INDEX[order.status]);

  return (
    <div className="space-y-6">
      {valid ? (
        <Card className="border-2 border-seal-800">
          <div className="flex flex-wrap items-center gap-5">
            <Seal size="lg" label="VERIFICADO" />
            <div className="min-w-0 flex-1">
              <p className="stamp inline-block px-3 py-1 text-sm font-bold tracking-widest text-seal-800 uppercase">
                Selo de autenticidade válido
              </p>
              <h1 className="font-display mt-2 text-2xl leading-tight font-bold text-seal-900">
                Este pedido é da {order.storeName} — conferido.
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                A assinatura digital da loja confere com os dados abaixo. Se qualquer dado
                tivesse sido alterado, este selo não apareceria.
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <Card className="border-2 border-alert-700 bg-alert-50">
          <h1 className="font-display text-2xl font-bold text-alert-700">
            Atenção: este link não passou na verificação
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink">
            A assinatura da loja <strong>não confere</strong> com os dados deste pedido. Alguém
            pode ter alterado o valor, a chave Pix ou o rastreio — ou o link foi gerado antes
            de a loja girar a chave de assinatura. <strong>Não pague nada por este link.</strong>
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink">
            O que fazer: fale com a loja por outro canal (telefone, site oficial ou loja
            física) e peça o link verificado de novo. Nunca pague uma “taxa de entrega” que
            chegou por mensagem.
          </p>
        </Card>
      )}

      <Card>
        <SectionTitle>Dados do pedido</SectionTitle>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-ink-faint">Produto</dt>
            <dd className="font-semibold">{order.product}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-faint">Valor</dt>
            <dd className="font-semibold">{formatBrl(order.valueCents)}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-faint">Cliente</dt>
            <dd className="font-semibold">{order.customerName}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-faint">Pedido criado em</dt>
            <dd className="font-semibold">{formatDatePt(order.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-faint">Loja</dt>
            <dd className="font-semibold">{order.storeName}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-faint">CNPJ da loja</dt>
            <dd className="font-semibold">{formatCnpj(order.storeCnpj)}</dd>
          </div>
        </dl>
      </Card>

      <Card>
        <SectionTitle hint="O código é o oficial dos Correios. Confira no site oficial se quiser — o link abaixo é o rastreio oficial.">
          Rastreio
        </SectionTitle>
        <p className="text-sm">
          <span className="font-semibold">Código:</span>{' '}
          <span className="rounded bg-seal-100 px-2 py-0.5 font-mono text-sm font-bold text-seal-900">
            {order.trackingCode}
          </span>{' '}
          · <span className="font-semibold text-seal-800">{STATUS_LABELS[order.status]}</span>
        </p>
        <ol className="mt-4 space-y-0">
          {timeline.map((event, i) => (
            <li key={event.label + String(i)} className="relative flex gap-3 pb-5 last:pb-0">
              <span
                className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                  event.done ? 'border-seal-800 bg-seal-800 text-paper' : 'border-seal-900/30 bg-card text-ink-faint'
                }`}
                aria-hidden="true"
              >
                {event.done ? (
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                ) : (
                  <span className="h-2 w-2 rounded-full bg-current" />
                )}
              </span>
              {i < timeline.length - 1 ? (
                <span className="absolute top-6 left-3 h-[calc(100%-1.5rem)] w-px bg-seal-900/20" aria-hidden="true" />
              ) : null}
              <div>
                <p className={`text-sm font-semibold ${event.done ? 'text-ink' : 'text-ink-faint'}`}>{event.label}</p>
                <p className="text-xs text-ink-faint">
                  {event.place} · {formatDateTimePt(event.at)}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4">
          <a
            className="text-sm font-semibold text-seal-800 underline"
            href={officialTrackingUrl(order.trackingCode)}
            target="_blank"
            rel="noreferrer"
          >
            Abrir o rastreio no site oficial dos Correios ↗
          </a>
        </p>
      </Card>

      <Card>
        <SectionTitle hint="A chave é mostrada mascarada: o suficiente para você reconhecer a sua, sem expor a chave inteira.">
          Pagamento — chave Pix verificada
        </SectionTitle>
        {valid ? (
          <>
            <p className="text-sm">
              <span className="font-semibold">Chave Pix ({pixKeyTypeLabel(pixKeyType(order.storePixKey))}):</span>{' '}
              <span className="rounded bg-seal-100 px-2 py-0.5 font-mono text-sm font-bold text-seal-900">
                {maskPixKey(order.storePixKey)}
              </span>
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Pague <strong>{formatBrl(order.valueCents)}</strong> somente para esta chave e
              somente se o selo acima estiver válido. A loja nunca cobra taxa extra de entrega
              por Pix — se alguém pedir outro valor ou outra chave, é golpe.
            </p>
          </>
        ) : (
          <p className="text-sm leading-relaxed text-ink">
            A chave Pix não é exibida porque o selo não validou. Não pague nada por este link.
          </p>
        )}
      </Card>

      <Card>
        <h2 className="text-base font-bold text-seal-900">Antes de pagar, confira os 3 pontos</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-ink-soft">
          <li>O selo de autenticidade está válido nesta página?</li>
          <li>O valor é o que você combinou com a loja ({formatBrl(order.valueCents)})?</li>
          <li>A chave Pix é a que a loja te passou por outro canal?</li>
        </ol>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Se qualquer resposta for “não”, pare e fale com a loja. O selo desta página é a
          prova — sem ele, não há pagamento.
        </p>
      </Card>
    </div>
  );
}
