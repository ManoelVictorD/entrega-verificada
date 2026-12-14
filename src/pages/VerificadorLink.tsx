// VerificadorLink.tsx — cole o link suspeito e receba o veredito.
import { useState } from 'react';
import { checkLink, type LinkCheckResult } from '../lib/linkcheck';
import { Card, ghostBtn, inputClass, primaryBtn } from '../components/ui';

const EXAMPLES: Array<{ label: string; url: string }> = [
  {
    label: 'Golpe real — site clonado com “taxa” de R$ 67,69',
    url: 'https://correios-rastreio.site/pagar?taxa=67,69',
  },
  {
    label: 'Golpe real — letra trocada (correlos)',
    url: 'https://www.correlos.com.br/rastreio?objeto=AA123456789BR',
  },
  {
    label: 'Link encurtado (destino escondido)',
    url: 'https://bit.ly/3abcXYZ',
  },
  {
    label: 'Site oficial dos Correios',
    url: 'https://rastreamento.correios.com.br/app/index.php?objeto=AA123456789BR',
  },
];

function verdictStyle(verdict: LinkCheckResult['verdict']): string {
  switch (verdict) {
    case 'golpe':
      return 'border-alert-700 bg-alert-50 text-alert-700';
    case 'suspeito':
      return 'border-amber-warn-700 bg-amber-warn-100 text-amber-warn-700';
    default:
      return 'border-seal-800 bg-seal-50 text-seal-900';
  }
}

export default function VerificadorLink() {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<LinkCheckResult | null>(null);

  function verify(url: string) {
    setResult(checkLink(url));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-seal-900">Verificador de link</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-soft">
          Chegou um link de rastreio ou de “taxa de entrega” por WhatsApp ou SMS? Cole aqui
          antes de clicar. O verificador analisa o endereço sem abri-lo e sem enviar nada para
          servidor nenhum — e explica o motivo em linguagem simples.
        </p>
      </div>

      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            verify(input);
          }}
        >
          <label className="block">
            <span className="block text-sm font-semibold">Cole o link suspeito</span>
            <textarea
              className={`${inputClass} mt-1 min-h-20 resize-y`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ex.: https://correios-rastreio.site/pagar?taxa=67,69"
              aria-label="Link suspeito para verificar"
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="submit" className={primaryBtn}>
              Verificar link
            </button>
            <button
              type="button"
              className={ghostBtn}
              onClick={() => {
                setInput('');
                setResult(null);
              }}
            >
              Limpar
            </button>
          </div>
        </form>
        <div className="mt-4 border-t border-seal-900/10 pt-3">
          <p className="text-xs font-semibold tracking-wide text-ink-faint uppercase">Testar com um exemplo</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                type="button"
                className={ghostBtn}
                onClick={() => {
                  setInput(ex.url);
                  verify(ex.url);
                }}
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {result ? (
        <Card className={`border-2 ${verdictStyle(result.verdict)}`}>
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-display text-2xl font-bold">
              {result.verdict === 'golpe'
                ? 'É golpe — não clique'
                : result.verdict === 'suspeito'
                  ? 'Suspeito — não pague antes de confirmar'
                  : 'Nenhum sinal de golpe encontrado'}
            </p>
            <span className="ml-auto rounded-full bg-white/70 px-3 py-1 text-xs font-bold">
              Placar de risco: {result.score}/100
            </span>
          </div>
          {/* Barra de risco em SVG (atributo width, não style inline — a CSP bloqueia style inline). */}
          <svg className="mt-3 h-3 w-full overflow-hidden rounded-full bg-white/70" role="img" aria-label={`Placar de risco ${result.score} de 100`}>
            <rect
              height="12"
              width={`${result.score}%`}
              rx="6"
              className={result.verdict === 'golpe' ? 'fill-alert-700' : result.verdict === 'suspeito' ? 'fill-amber-warn-700' : 'fill-seal-800'}
            />
          </svg>
          <p className="mt-3 text-sm leading-relaxed">{result.summary}</p>
          {result.host ? (
            <p className="mt-1 text-xs">
              Endereço analisado: <span className="font-mono font-semibold">{result.host}</span>
            </p>
          ) : null}
          <ul className="mt-4 space-y-3">
            {result.findings.map((finding) => (
              <li key={finding.reason} className="rounded-lg bg-white/70 p-3">
                <p className="text-sm font-semibold">{finding.reason}</p>
                <p className="mt-0.5 text-sm">{finding.advice}</p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-relaxed opacity-90">
            Limite honesto: a análise é por heurística local — um domínio novo e limpo pode ser
            golpe, e um link “seguro” aqui não prova que o site é da loja. A prova final é
            sempre a página de entrega verificada da loja, com o fingerprint conferido no canal oficial dela.
          </p>
        </Card>
      ) : null}

      <Card>
        <h2 className="text-base font-bold text-seal-900">Se for golpe, faça isso</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-ink-soft">
          <li>Não clique no link e não pague nada.</li>
          <li>Bloqueie o número que mandou a mensagem.</li>
          <li>Denuncie a mensagem no WhatsApp (segure a mensagem → Denunciar).</li>
          <li>Avise a loja verdadeira: ela precisa saber que estão usando o nome dela.</li>
        </ol>
      </Card>
    </div>
  );
}
