// linkcheck.ts — verificador de link suspeito (o coração da defesa do cliente).
//
// O golpe clonado dos Correios (ESET, 07/12/2026) chega por WhatsApp/SMS
// com um link parecido com o oficial e cobra R$ 67,69 de "taxa" por Pix.
// Este verificador analisa o LINK (sem abri-lo e sem enviar nada a servidor
// nenhum) e devolve um veredito em linguagem simples, com os motivos.
//
// Limite honesto: heurística local não é prova absoluta — um domínio novo
// e limpo pode ser golpe, e um domínio legítimo pode parecer suspeito.
// Por isso o veredito "seguro" nunca diz "é 100% seguro": diz que nenhum
// sinal de golpe foi encontrado E que a confirmação final é a página de entrega
// verificada com o fingerprint da loja conferido no canal oficial.

export type Verdict = 'golpe' | 'suspeito' | 'seguro';

export interface LinkFinding {
  /** Peso no placar (0–100). */
  points: number;
  /** Motivo em linguagem simples, sem jargão. */
  reason: string;
  /** O que o cliente deve fazer a respeito deste sinal. */
  advice: string;
}

export interface LinkCheckResult {
  verdict: Verdict;
  score: number;
  host: string;
  findings: LinkFinding[];
  summary: string;
}

/** Domínios oficiais dos Correios (rastreio e site). */
const OFFICIAL_HOSTS = new Set([
  'correios.com.br',
  'www.correios.com.br',
  'rastreamento.correios.com.br',
  'app.correios.com.br',
]);

/** Encurtadores conhecidos — escondem o destino real do link. */
const SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 'goo.gl', 't.co', 'ow.ly', 'is.gd', 'buff.ly',
  'rebrand.ly', 'cutt.ly', 'shorte.st', 'adf.ly', 'bitly.is', 'tiny.cc',
  's.id', 'encurtador.com.br', 'shorturl.at', 'rb.gy', 'qr.net',
]);

/** TLDs muito usados em domínios de golpe no Brasil (sinal, não prova). */
const SUSPICIOUS_TLDS = new Set(['.site', '.top', '.xyz', '.online', '.click', '.shop', '.buzz', '.fun', '.icu', '.work', '.live']);

/** Palavras de urgência/cobrança típicas do golpe da "taxa". */
const SCAM_WORDS = [
  'taxa', 'regularize', 'regularizar', 'bloqueado', 'bloqueio', 'suspenso',
  'pagamento pendente', 'liberar', 'liberação', 'vencimento', 'imediato',
  'urgente', 'última chance', 'evite multa', 'alfândega', 'desembaraço',
];

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return dp[m][n];
}

/** Distância mínima do host (sem www) para "correios.com.br" e "correios". */
function typosquatDistance(host: string): number {
  const bare = host.replace(/^www\./, '');
  const base = bare.replace(/\.com\.br$/, '').replace(/\.(com|br)$/, '');
  return Math.min(levenshtein(bare, 'correios.com.br'), levenshtein(base, 'correios'));
}

/**
 * Analisa um link (ou texto contendo um link) sem abri-lo.
 * Aceita URL com ou sem esquema; sem esquema, assume https para análise.
 */
export function checkLink(rawInput: string): LinkCheckResult {
  const findings: LinkFinding[] = [];
  const input = rawInput.trim();
  if (input.length === 0) {
    return {
      verdict: 'suspeito', score: 30, host: '',
      findings: [{ points: 30, reason: 'Você não colou nenhum link.', advice: 'Cole o link completo que chegou na mensagem.' }],
      summary: 'Nenhum link para verificar.',
    };
  }
  if (input.length > 2048) {
    return {
      verdict: 'suspeito', score: 30, host: '',
      findings: [{ points: 30, reason: 'O texto colado é longo demais para ser um link.', advice: 'Cole só o link, sem o resto da mensagem.' }],
      summary: 'Texto longo demais para um link.',
    };
  }

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
  } catch {
    return {
      verdict: 'suspeito', score: 40, host: '',
      findings: [{ points: 40, reason: 'Isso não parece um endereço de site válido.', advice: 'Confira se copiou o link inteiro, do começo ao fim.' }],
      summary: 'Endereço inválido.',
    };
  }

  const host = url.hostname.toLowerCase();
  const full = `${url.hostname}${url.pathname}${url.search}`.toLowerCase();
  let score = 0;
  const add = (points: number, reason: string, advice: string) => {
    findings.push({ points, reason, advice });
    score += points;
  };

  // 1. Esquema: http (sem cadeado) em página que pede pagamento.
  if (url.protocol === 'http:') {
    add(25, 'O link começa com "http://" e não "https://" — não tem cadeado.', 'Site de entrega e pagamento tem que ter cadeado. Não digite nada nele.');
  }

  // 2. Domínio oficial dos Correios.
  const isOfficial = OFFICIAL_HOSTS.has(host) || host.endsWith('.correios.com.br');
  if (isOfficial) {
    add(-40, 'O endereço é o site oficial dos Correios.', 'Mesmo assim, confira o pedido na página da loja e o fingerprint da chave no canal oficial antes de pagar qualquer taxa.');
  } else {
    // 3. Typosquatting: parecido com "correios" mas não é.
    const distance = typosquatDistance(host);
    const mentionsCorreios = /correio|rastrei|entrega|encomenda/.test(full);
    // Nome "correios" no endereço sem ser o oficial, ou letra trocada
    // (correlos, correios com hífen/sufixo): é a imitação do golpe.
    if (mentionsCorreios && (distance <= 3 || host.includes('correios'))) {
      add(60, `O endereço parece com o dos Correios, mas NÃO é o oficial — é uma imitação (ex.: "${host}").`, 'Não clique e não pague nada. O site oficial é correios.com.br, sem letra trocada.');
    } else if (mentionsCorreios) {
      add(20, 'O link fala de Correios/rastreio, mas o endereço não é o site oficial.', 'O rastreio verdadeiro vem na página de entrega verificada da loja, com o fingerprint conferido no canal oficial.');
    }
    // 4. Encurtador esconde o destino.
    if (SHORTENERS.has(host.replace(/^www\./, ''))) {
      add(35, 'O link é encurtado — ele esconde para onde leva de verdade.', 'Peça à loja o link completo da página de entrega verificada, sem encurtador.');
    }
    // 5. TLD suspeito.
    for (const tld of SUSPICIOUS_TLDS) {
      if (host.endsWith(tld)) {
        add(25, `O endereço termina em "${tld}", um final muito usado em sites de golpe.`, 'Site oficial de entrega não usa esse final. Desconfie.');
        break;
      }
    }
    // 6. IP no lugar do nome do site.
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
      add(40, 'O endereço é um número (IP) e não um nome de site.', 'Site de loja e de entrega tem nome. Não abra.');
    }
    // 7. Caracteres que escondem o destino: @, muitos subdomínios, punycode.
    if (url.username !== '' || full.includes('@')) {
      add(30, 'O link tem "@" no meio — tudo antes dele é ignorado pelo navegador.', 'O destino real é o que vem depois do "@". Não confie no que vem antes.');
    }
    if (host.split('.').length > 4) {
      add(15, 'O endereço tem subdomínios demais — uma forma de imitar um site conhecido.', 'Leia o endereço da direita para a esquerda: o domínio real é o final dele.');
    }
    if (/^xn--/.test(host) || host.split('.').some((p) => p.startsWith('xn--'))) {
      add(30, 'O endereço usa caracteres especiais disfarçados (punycode) — pode imitar letras de um site conhecido.', 'Não abra: copie o link e confira com a loja por outro canal.');
    }
  }

  // 8. Palavras de golpe no link ou no texto colado junto.
  const lowerInput = input.toLowerCase();
  const foundWords = SCAM_WORDS.filter((w) => lowerInput.includes(w));
  if (foundWords.length > 0 && !isOfficial) {
    add(
      15 * Math.min(foundWords.length, 2),
      `O link ou a mensagem usa palavra de pressão: ${foundWords.slice(0, 3).map((w) => `"${w}"`).join(', ')}.`,
      'Golpista cria pressa para você pagar sem pensar. Pare, respire e confira com a loja.',
    );
  }

  // 9. Valor da "taxa" do golpe conhecido (R$ 67,69) no texto colado.
  if (/67[,.]69/.test(lowerInput)) {
    add(45, 'Aparece o valor R$ 67,69 — o valor exato da "taxa" do golpe clonado dos Correios.', 'Os Correios não cobram taxa de entrega por Pix em link de mensagem. É golpe.');
  }

  // 10. Parâmetros suspeitos (redirecionamento).
  if (/[?&](url|redirect|next|dest|u)=/i.test(url.search)) {
    add(15, 'O link tem um redirecionamento embutido (leva para outro endereço depois).', 'O destino final pode ser diferente do que aparece. Confira antes de abrir.');
  }

  const clamped = Math.max(0, Math.min(100, score));
  const verdict: Verdict = clamped >= 60 ? 'golpe' : clamped >= 30 ? 'suspeito' : 'seguro';
  const summary =
    verdict === 'golpe'
      ? 'Veredito: é golpe. Não clique, não pague nada e denuncie a mensagem.'
      : verdict === 'suspeito'
        ? 'Veredito: suspeito. Não pague nada antes de confirmar com a loja por outro canal (telefone ou site oficial).'
        : 'Veredito: nenhum sinal de golpe foi encontrado neste link. Mesmo assim, antes de pagar, confira o pedido na página de entrega verificada e o fingerprint da loja no canal oficial dela.';
  return { verdict, score: clamped, host, findings, summary };
}
