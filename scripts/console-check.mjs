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
 * pedido demo com selo válido, rodar o verificador de link no exemplo de
 * golpe e criar um pedido pelo formulário), e sai com código diferente de
 * zero se houver qualquer mensagem — imprimindo a lista completa.
 *
 * A assinatura do link de verificação é calculada aqui com o node:crypto
 * (createHmac) sobre a mensagem canônica — o mesmo algoritmo do app, cuja
 * igualdade com o node:crypto é coberta pelos testes (`orders.test.ts` +
 * `sha256.test.ts`). A chave HMAC é lida do localStorage do navegador,
 * onde o app a gerou na primeira abertura.
 *
 * Uso:
 *   CHROMIUM_EXECUTABLE=/caminho/do/chrome node scripts/console-check.mjs <url> [timeoutMs]
 */
import { chromium } from 'playwright-core';
import { createHmac } from 'node:crypto';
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

// Mensagem canônica assinada — espelha `signedMessage` de src/lib/orders.ts.
function signedMessage(order) {
  return [
    'entrega-verificada:v1',
    order.id,
    order.storeName.trim(),
    order.storeCnpj.replace(/\D/g, ''),
    order.storePixKey.trim(),
    order.customerName.trim(),
    order.product.trim(),
    String(order.valueCents),
    order.trackingCode.trim().toUpperCase(),
  ].join('|');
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

    // 2. Verificar um pedido demo com selo válido.
    const demo = await page.evaluate(() => {
      const secret = localStorage.getItem('entrega-verificada:store-secret:v1') ?? '';
      const orders = JSON.parse(localStorage.getItem('entrega-verificada:orders:v1') ?? '[]');
      return { secret, order: orders[0] ?? null };
    });
    if (!demo.order || !demo.secret) {
      fail('pedido demo ou chave HMAC não encontrados no localStorage — o check não vale.');
    } else {
      const sig = createHmac('sha256', demo.secret).update(signedMessage(demo.order), 'utf8').digest('hex').slice(0, 32);
      const base = url.endsWith('/') ? url.slice(0, -1) : url;
      // A base do app termina com '/': o hash vem DEPOIS dela
      // ('.../entrega-verificada/#/verificar?...'). Sem a barra, o
      // vite preview redireciona e o hash se perde.
      await page.goto(`${base}/#/verificar?pid=${encodeURIComponent(demo.order.id)}&sig=${sig}`, { waitUntil: 'load', timeout: timeoutMs });
      await page.waitForTimeout(1200);
      if ((await page.getByText('Selo de autenticidade válido').count()) === 0) {
        fail('a página de verificação não mostrou o selo válido para o pedido demo.');
      }
      // 3. Mesmo pedido com assinatura adulterada tem que mostrar o alerta.
      const badSig = sig.slice(0, 31) + (sig[31] === '0' ? '1' : '0');
      await page.goto(`${base}/#/verificar?pid=${encodeURIComponent(demo.order.id)}&sig=${badSig}`, { waitUntil: 'load', timeout: timeoutMs });
      await page.waitForTimeout(1200);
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

    // 5. Criar pedido pelo formulário (caminho principal da loja).
    await page.getByRole('link', { name: 'Criar pedido', exact: true }).first().click({ timeout: timeoutMs });
    await page.getByPlaceholder('Ex.: Papelaria Horizonte').fill('Loja Teste Console');
    await page.getByPlaceholder('00.000.000/0001-00').fill('12.345.678/0001-95');
    await page.getByPlaceholder('Ex.: contato@loja.com.br').fill('contato@lojateste.com.br');
    await page.getByPlaceholder('Ex.: Ana Souza').fill('Cliente Console');
    await page.getByPlaceholder('Ex.: Kit papelaria criativa').fill('Produto de teste');
    await page.getByPlaceholder('89,90').fill('42,90');
    await page.getByPlaceholder('AA123456789BR').fill('CC123456789BR');
    await page.getByRole('button', { name: 'Gerar link verificado' }).click({ timeout: timeoutMs });
    await page.waitForTimeout(1200);
    if ((await page.getByText('Link verificado gerado').count()) === 0) {
      fail('o formulário de criar pedido não gerou o link verificado.');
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

console.log('OK: console totalmente silencioso — 0 mensagens (app montado, 4 abas navegadas, selo válido + selo adulterado, verificador de link, pedido criado).');
