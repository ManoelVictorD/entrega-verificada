/**
 * console-check.mjs — verificação A39 (console totalmente silencioso).
 *
 * Abre o site construído no Chromium headless com o Playwright
 * (playwright-core, devDependency — sem baixar navegador: o binário vem de
 * CHROMIUM_EXECUTABLE ou do chromium_headless_shell já instalado em
 * ~/.cache/ms-playwright; no CI usa o Chrome pré-instalado no runner).
 *
 * Captura TODAS as mensagens do console (log, info, warning, error),
 * exceções não tratadas (pageerror) e requisições falhadas durante o
 * carregamento + a interação básica (navegar pelas 4 abas, verificar um
 * pedido demo (assinatura consistente, loja não confirmada sem fingerprint), verificar a assinatura adulterada, rodar o
 * verificador de link no exemplo de golpe, criar o cofre com senha e criar
 * um pedido pelo formulário), e sai com código diferente de zero se houver
 * qualquer mensagem — imprimindo a lista completa.
 *
 * O link de verificação NÃO é calculado aqui: o script clica no botão
 * "Ver página do cliente" do painel (o caminho real da loja) e, para o caso
 * adulterado, decodifica o payload `d` desse link, altera um caractere do
 * meio da assinatura dentro dele e recodifica (payload íntegro, assinatura
 * inválida — é esse caminho que tem que gerar o alerta).
 *
 * Uso:
 *   CHROMIUM_EXECUTABLE=/caminho/do/chrome node scripts/console-check.mjs <url> [timeoutMs]
 */
import { chromium } from 'playwright-core';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2];
const timeoutMs = Number(process.argv[3] || 30000);

if (!url) {
  console.error('Uso: node scripts/console-check.mjs <url> [timeoutMs]');
  process.exit(2);
}

function findChromium() {
  const candidates = [];
  if (process.env.CHROMIUM_EXECUTABLE) candidates.push(process.env.CHROMIUM_EXECUTABLE);
  if (process.env.CHROME_PATH) candidates.push(process.env.CHROME_PATH);
  // chromium_headless_shell instalado no ambiente (Playwright).
  const cache = join(homedir(), '.cache', 'ms-playwright');
  try {
    for (const entry of readdirSync(cache)) {
      if (entry.startsWith('chromium_headless_shell-')) {
        candidates.push(join(cache, entry, 'chrome-headless-shell-linux64', 'chrome-headless-shell'));
      }
    }
  } catch {
    // sem cache — tenta os binários do sistema
  }
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) {
    candidates.push(p);
  }
  return candidates.find((p) => p && existsSync(p)) ?? null;
}

const executablePath = findChromium();
if (!executablePath) {
  console.error(
    'FALHOU: nenhum binário Chromium/Chrome encontrado.\n' +
      'Defina CHROMIUM_EXECUTABLE com o caminho do binário (ex.: o chromium_headless_shell em ~/.cache/ms-playwright).',
  );
  process.exit(2);
}

const findings = [];
const seen = new Set();
function addFinding(source, type, text) {
  const key = `${source}|${type}|${text}`;
  if (seen.has(key)) return;
  seen.add(key);
  findings.push({ source, type, text });
}

function fail(message) {
  console.error(`FALHOU: ${message}`);
  process.exitCode = process.exitCode ?? 1;
}

let browser;
try {
  browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  page.on('console', (msg) => {
    addFinding('console', msg.type(), msg.text());
  });
  page.on('pageerror', (error) => {
    addFinding('exception', 'error', String(error));
  });
  page.on('requestfailed', (request) => {
    addFinding('request', 'error', `Failed to load resource: ${request.url()} (${request.failure()?.errorText ?? 'sem detalhe'})`);
  });

  await page.goto(url, { waitUntil: 'load', timeout: timeoutMs });
  await page.waitForTimeout(3000);

  // O app montou? Sem isso o check poderia passar com a página em branco.
  const rootLength = await page.evaluate(() => document.getElementById('root')?.innerHTML.length ?? 0);
  if (!rootLength) {
    fail('o app não montou (div#root vazia) — o check não vale.');
  } else {
    // 1. Navegar pelas abas do app.
    for (const label of ['Criar pedido', 'Verificador de link', 'Como funciona', 'Painel da loja']) {
      await page.getByRole('link', { name: label, exact: true }).first().click({ timeout: timeoutMs });
      await page.waitForTimeout(800);
    }

    // 2. Verificar um pedido demo com selo válido (caminho real: botão do painel).
    await page.getByRole('link', { name: 'Painel da loja', exact: true }).first().click({ timeout: timeoutMs });
    await page.waitForTimeout(800);
    await page.getByRole('link', { name: 'Ver página do cliente' }).first().click({ timeout: timeoutMs });
    await page.waitForTimeout(1500);
    if ((await page.getByText('Assinatura consistente, loja não confirmada').count()) === 0) {
      fail('a página de verificação não mostrou o veredito de assinatura consistente do pedido demo.');
    }
    // 3. Mesmo link com assinatura adulterada tem que mostrar o alerta.
    const goodUrl = page.url();
    // Formato atual (auditoria 14/12): o link carrega o payload COMPLETO em
    // `d` (JSON em base64url com dados + sig + pub). Adulterar um caractere
    // do meio de `d` quebra o JSON/schema antes da verificação — a página
    // cai em "fora do formato" e o caminho da assinatura nunca é exercido.
    // O certo é decodificar o payload, adulterar a ASSINATURA dentro dele
    // e recodificar: payload íntegro, assinatura inválida, alerta exigido.
    // Adultera um caractere do MEIO da assinatura: o último caractere carrega
    // só bits de preenchimento do base64 (trocar 'A' por 'B' ali não muda o
    // byte decodificado — a assinatura continuaria válida).
    const flipMiddle = (value) => {
      const i = Math.floor(value.length / 2);
      const mid = value[i] === 'A' ? 'B' : 'A';
      return `${value.slice(0, i)}${mid}${value.slice(i + 1)}`;
    };
    let badUrl = goodUrl;
    const payloadMatch = goodUrl.match(/([?&]d=)([^&]+)/);
    if (payloadMatch) {
      try {
        const payload = JSON.parse(
          Buffer.from(decodeURIComponent(payloadMatch[2]), 'base64url').toString('utf8'),
        );
        if (typeof payload.sig === 'string' && payload.sig.length > 2) {
          payload.sig = flipMiddle(payload.sig);
          const tampered = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
          badUrl = goodUrl.replace(payloadMatch[0], `${payloadMatch[1]}${encodeURIComponent(tampered)}`);
        }
      } catch {
        badUrl = goodUrl; // payload ilegível: o fail abaixo acusa o check
      }
    } else {
      // Link legado pid/sig/pub: adultera o parâmetro sig direto.
      badUrl = goodUrl.replace(/([?&]sig=)([^&]+)/, (_m, prefix, value) => `${prefix}${flipMiddle(value)}`);
    }
    if (badUrl === goodUrl) {
      fail('não foi possível adulterar a assinatura no endereço — o check não vale.');
    } else {
      await page.goto(badUrl, { waitUntil: 'load', timeout: timeoutMs });
      await page.waitForTimeout(1500);
      if ((await page.getByText('não passou na verificação').count()) === 0) {
        fail('a assinatura adulterada não gerou o alerta na página de verificação.');
      }
    }

    // 4. Verificador de link: o exemplo de golpe tem que dar "É golpe".
    await page.goto(url, { waitUntil: 'load', timeout: timeoutMs });
    await page.getByRole('link', { name: 'Verificador de link', exact: true }).first().click({ timeout: timeoutMs });
    await page.getByRole('button', { name: /Golpe real — site clonado/ }).click({ timeout: timeoutMs });
    await page.waitForTimeout(800);
    if ((await page.getByText('É golpe — não clique').count()) === 0) {
      fail('o verificador de link não marcou o exemplo de golpe como golpe.');
    }

    // 5. Criar o cofre com senha e criar um pedido pelo formulário.
    await page.getByRole('link', { name: 'Criar pedido', exact: true }).first().click({ timeout: timeoutMs });
    await page.waitForTimeout(800);
    // O cofre aparece no topo de Criar pedido quando não há cofre.
    const passphraseInput = page.getByPlaceholder('Mínimo 12 caracteres');
    if ((await passphraseInput.count()) > 0) {
      await passphraseInput.first().fill('senha-console-123');
      await page.getByPlaceholder('Digite a senha de novo').fill('senha-console-123');
      await page.getByRole('button', { name: 'Criar cofre', exact: true }).click({ timeout: timeoutMs });
      await page.waitForTimeout(1200);
      if ((await page.getByText('Cofre desbloqueado').count()) === 0) {
        fail('o cofre não desbloqueou depois de criado.');
      }
    }
    await page.getByPlaceholder('Ex.: Papelaria Horizonte').fill('Loja Teste Console');
    await page.getByPlaceholder('00.000.000/0001-00').fill('12.345.678/0001-95');
    await page.getByPlaceholder('Ex.: contato@loja.com.br').fill('contato@lojateste.com.br');
    await page.getByPlaceholder('Ex.: Ana Souza').fill('Cliente Console');
    await page.getByPlaceholder('Ex.: Kit papelaria criativa').fill('Produto de teste');
    await page.getByPlaceholder('89,90').fill('42,90');
    await page.getByPlaceholder('AA123456789BR').fill('CC123456789BR');
    await page.getByRole('button', { name: 'Gerar link verificado' }).click({ timeout: timeoutMs });
    await page.waitForTimeout(1500);
    if ((await page.getByText('Link verificado gerado').count()) === 0) {
      fail('o formulário de criar pedido não gerou o link verificado.');
    }
    // 6. O pedido recém-criado verifica (clica em "Abrir página do cliente").
    await page.getByRole('link', { name: 'Abrir página do cliente' }).click({ timeout: timeoutMs });
    await page.waitForTimeout(1500);
    if ((await page.getByText('Assinatura consistente, loja não confirmada').count()) === 0) {
      fail('o pedido criado pelo formulário não mostrou o veredito de assinatura consistente.');
    }
  }
} catch (error) {
  console.error(`FALHOU: ${error.message}`);
  process.exitCode = process.exitCode ?? 1;
} finally {
  await browser?.close();
}

if (process.exitCode) process.exit(process.exitCode);

if (findings.length > 0) {
  console.error(`FALHOU: ${findings.length} mensagem(ns) no console (A39 exige zero):`);
  for (const f of findings) {
    console.error(`- [${f.source}/${f.type}] ${f.text}`);
  }
  process.exit(1);
}

console.log('OK: console totalmente silencioso — 0 mensagens (app montado, 4 abas navegadas, assinatura consistente + assinatura adulterada, verificador de link, cofre criado, pedido criado e verificado).');
