// Verificar.tsx — a página pública de verificação do pedido (o que o cliente vê).
//
// DOIS NÍVEIS, SEM CONFUNDIR (auditoria 14/12):
// 1) Assinatura consistente: os dados do link batem com a assinatura feita
//    pela chave privada correspondente à pública do próprio link. Prova
//    que nada foi alterado depois de assinado — NÃO prova que quem
//    assinou é a loja (golpista gera o próprio par e assina dados falsos).
// 2) Loja confirmada: além disso, o cliente confere o fingerprint SHA-256
//    da chave com o publicado num canal oficial da loja. Só então a tela
//    mostra o selo de autenticidade e libera a chave Pix. Sem essa
//    conferência, o veredito é "assinatura consistente, loja não
//    confirmada" e a Pix fica escondida.
// O pedido viaja inteiro no payload `d` do link (abre em qualquer
// aparelho); links antigos pid/sig/pub buscam o pedido local (legado).
import { useEffect, useMemo, useState } from 'react';
import { loadOrders } from '../lib/store';
import {
  assessOrderSignature, decodeOrderPayload, formatBrl, formatDatePt, formatDateTimePt,
  STATUS_INDEX, STATUS_LABELS, type OrderAssessment,
} from '../lib/orders';
import { fingerprintsMatch } from '../lib/signing';
import { formatCnpj } from '../lib/cnpj';
import { maskPixKey, pixKeyType, pixKeyTypeLabel } from '../lib/pix';
import { officialTrackingUrl, trackingTimeline } from '../lib/tracking';
import { Card, Seal, SectionTitle, inputClass } from '../components/ui';

export default function Verificar({
  pid, sig, pub, d,
}: {
  pid: string;
  sig: string;
  pub: string;
  d: string;
}) {
  const fromPayload = useMemo(() => (d ? decodeOrderPayload(d) : null), [d]);
  const order = useMemo(
    () => fromPayload ?? loadOrders().find((o) => o.id === pid) ?? null,
    [fromPayload, pid],
  );
  const effSig = fromPayload ? fromPayload.sig : sig;
  const effPub = fromPayload ? fromPayload.pub : pub;
  const [assessment, setAssessment] = useState<OrderAssessment | null>(null);
  const [expectedFingerprint, setExpectedFingerprint] = useState('');

  useEffect(() => {
    if (!order) return;
    let cancelled = false;
    void assessOrderSignature(effPub, order, effSig).then((result) => {
      if (!cancelled) setAssessment(result);
    });
    return () => {
      cancelled = true;
    };
  }, [order, effSig, effPub]);

  if (!d && (!pid || !sig || !pub)) {
    return (
      <Card>
        <h1 className="font-display text-2xl font-bold text-seal-900">Link incompleto</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Este link não traz o pedido assinado. Peça à loja o link completo da página de
          entrega verificada.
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
    // Payload presente mas ilegível = link adulterado ou truncado: é falha
    // de verificação, com o mesmo alerta da assinatura inválida — nunca um
    // neutro "não encontrado" que o cliente possa confundir com erro nosso.
    return (
      <Card className={d ? 'border-2 border-alert-700 bg-alert-50' : undefined}>
        <h1 className="font-display text-2xl font-bold text-alert-700">
          {d ? 'Atenção: este link não passou na verificação' : 'Pedido não encontrado'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          {d
            ? 'O pedido deste link está fora do formato esperado e não pôde ser lido — alguém pode ter alterado o link. Não pague nada por este link; peça à loja o link verificado de novo, por outro canal.'
            : `Não encontramos o pedido ${pid} neste aparelho. Links antigos só abrem onde o pedido foi criado; peça à loja um link novo, que leva o pedido assinado inteiro e abre em qualquer aparelho.`}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Se você recebeu este link por mensagem e não conhece a loja, não pague nada: confira
          com a loja por outro canal (telefone ou site oficial) antes de qualquer pagamento.
        </p>
      </Card>
    );
  }

  if (assessment === null) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 text-center">
        <p className="text-sm text-ink-soft">Verificando a assinatura do pedido…</p>
      </div>
    );
  }

  const valid = assessment.valid;
  const identityConfirmed =
    valid && fingerprintsMatch(expectedFingerprint, assessment.fingerprint);

  const timeline = trackingTimeline(order.trackingCode, order.createdAt, STATUS_INDEX[order.status]);

  return (
    <div className="space-y-6">
      {valid && identityConfirmed ? (
        <Card className="border-2 border-seal-800">
          <div className="flex flex-wrap items-center gap-5">
            <Seal size="lg" label="VERIFICADO" />
            <div className="min-w-0 flex-1">
              <p className="stamp inline-block px-3 py-1 text-sm font-bold tracking-widest text-seal-800 uppercase">
                Loja confirmada pelo fingerprint
              </p>
              <h1 className="font-display mt-2 text-2xl leading-tight font-bold text-seal-900">
                Este pedido é da {order.storeName} — conferido.
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                A assinatura confere com os dados abaixo e o fingerprint da chave é o mesmo
                publicado no canal oficial da loja. Se qualquer dado tivesse sido alterado, a
                assinatura não conferiria.
              </p>
            </div>
          </div>
        </Card>
      ) : valid ? (
        <Card className="border-2 border-gold-600">
          <p className="stamp inline-block px-3 py-1 text-sm font-bold tracking-widest text-gold-700 uppercase">
            Assinatura consistente, loja não confirmada
          </p>
          <h1 className="font-display mt-2 text-2xl leading-tight font-bold text-seal-900">
            Os dados não foram alterados depois de assinados — mas ainda não sabemos se quem
            assinou é a {order.storeName}.
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            Qualquer pessoa pode gerar uma chave própria e assinar um pedido com o nome de
            outra loja. Para confirmar a loja, confira o fingerprint abaixo com o publicado
            num canal oficial dela (site, perfil oficial ou nota do pedido) — sem vir deste
            link. <strong>Não pague antes dessa conferência.</strong>
          </p>
          <p className="mt-3 text-sm">
            Fingerprint da chave deste link:{' '}
            <span className="font-mono font-bold break-all">{assessment.fingerprint}</span>
          </p>
          <label className="mt-3 block max-w-xl">
            <span className="block text-sm font-semibold">
              Cole aqui o fingerprint publicado no canal oficial da loja
            </span>
            <input
              className={`${inputClass} mt-1 font-mono`}
              value={expectedFingerprint}
              onChange={(e) => setExpectedFingerprint(e.target.value)}
              placeholder="Ex.: A1B2 C3D4 … (o fingerprint inteiro)"
              autoComplete="off"
            />
          </label>
          {expectedFingerprint.trim() ? (
            <p className="mt-2 text-sm font-semibold text-alert-700" role="alert">
              O fingerprint colado não é o desta chave (ou está incompleto). Não pague por
              este link: fale com a loja por outro canal.
            </p>
          ) : null}
          {assessment.legacy ? (
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Link antigo: o status e a data de criação exibidos abaixo não estão cobertos
              pela assinatura. Peça à loja um link novo.
            </p>
          ) : null}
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
        <SectionTitle hint="A chave é mostrada mascarada, e só depois de a loja ser confirmada pelo fingerprint.">
          Pagamento — chave Pix
        </SectionTitle>
        {identityConfirmed ? (
          <>
            <p className="text-sm">
              <span className="font-semibold">Chave Pix ({pixKeyTypeLabel(pixKeyType(order.storePixKey))}):</span>{' '}
              <span className="rounded bg-seal-100 px-2 py-0.5 font-mono text-sm font-bold text-seal-900">
                {maskPixKey(order.storePixKey)}
              </span>
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Pague <strong>{formatBrl(order.valueCents)}</strong> somente para esta chave.
              A loja nunca cobra taxa extra de entrega por Pix — se alguém pedir outro valor
              ou outra chave, é golpe.
            </p>
          </>
        ) : (
          <p className="text-sm leading-relaxed text-ink">
            {valid
              ? 'A chave Pix só aparece depois de você confirmar a loja pelo fingerprint publicado no canal oficial dela. Não pague nada antes disso.'
              : 'A chave Pix não é exibida porque a assinatura não conferiu. Não pague nada por este link.'}
          </p>
        )}
      </Card>

      <Card>
        <h2 className="text-base font-bold text-seal-900">Antes de pagar, confira os 3 pontos</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-ink-soft">
          <li>Você conferiu o fingerprint da chave com o publicado no canal oficial da loja e a página confirmou a loja?</li>
          <li>O valor é o que você combinou com a loja ({formatBrl(order.valueCents)})?</li>
          <li>A chave Pix é a que a loja te passou por outro canal?</li>
        </ol>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Se qualquer resposta for “não”, pare e fale com a loja por outro canal. Assinatura
          consistente sem fingerprint conferido não é prova de que o pedido é da loja — sem a
          confirmação, não há pagamento.
        </p>
      </Card>
    </div>
  );
}
