# Entrega Verificada

[![CI](https://github.com/ManoelVictorD/entrega-verificada/actions/workflows/ci.yml/badge.svg)](https://github.com/ManoelVictorD/entrega-verificada/actions/workflows/ci.yml)
[![Pages](https://github.com/ManoelVictorD/entrega-verificada/actions/workflows/pages.yml/badge.svg)](https://github.com/ManoelVictorD/entrega-verificada/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-seal.svg)](LICENSE)

**A loja prova que é ela — antes de você pagar.**

> Use no ar: **https://manoelvictord.github.io/entrega-verificada/** · também instalável como app (PWA) no celular.

## A dor

Golpistas clonam o site dos Correios e cobram **R$ 67,69 de “taxa” por Pix** para “liberar” uma encomenda (alerta da ESET, 07/12/2026). O link chega por WhatsApp ou SMS, com a aparência do site oficial — e o cliente não tem como saber se o link de rastreio que recebeu veio da loja ou do golpe. A loja honesta, por sua vez, não tem como provar que é real.

O **Entrega Verificada** resolve isso com uma página de entrega verificada por pedido: a loja gera um link com **assinatura digital ECDSA** (marca + CNPJ + rastreio oficial + chave Pix verificada) e compartilha no WhatsApp; o cliente abre o link, vê o **selo de autenticidade** e confere tudo antes de pagar qualquer coisa. E quem recebeu um link suspeito — sem pedido — cola no **verificador de link** e recebe o veredito em linguagem simples.

## O que a v1 faz

- **Painel da loja** — pedidos com status (máquina de estados: criado → postado → em trânsito → saiu para entrega → entregue), estatísticas, dados da loja (nome, CNPJ validado, chave Pix) e o cofre da chave de assinatura (senha da loja + rotação).
- **Criar pedido** — formulário com validação de tudo antes de gerar o link: CNPJ com dígitos verificadores, chave Pix (CPF, CNPJ, e-mail, telefone ou aleatória), código de rastreio no formato S10 dos Correios e valor em centavos inteiros. Gera o link verificado + a mensagem pronta para o WhatsApp.
- **Página pública de verificação** — o que o cliente vê: selo de autenticidade válido (ou o alerta vermelho quando a assinatura não bate), dados do pedido e da loja, linha do tempo do rastreio, link para o rastreio oficial dos Correios e a chave Pix **mascarada** (só o suficiente para reconhecer). Se qualquer dado for alterado, o selo some.
- **Verificador de link suspeito** — cola o link e recebe o veredito (**é golpe / suspeito / seguro**) com placar de risco 0–100 e cada motivo explicado em linguagem simples: imitação do nome dos Correios (typosquatting), encurtador escondendo o destino, TLD usado em golpe, http sem cadeado, IP no lugar de nome, “@” escondendo o destino, punycode, palavras de pressão e o valor exato da taxa do golpe (R$ 67,69).
- **Como funciona** — o golpe explicado, a defesa passo a passo e os limites honestos do app.
- **PWA instalável e offline-first** — instale na tela inicial e use sem internet. Todos os dados ficam no aparelho (localStorage); nada é enviado para servidor nenhum.

## Exemplo verificado à mão

Pedido demo (loja fictícia “Papelaria Horizonte”, CNPJ 12.345.678/0001-95):

| Campo | Valor |
| --- | --- |
| Produto | Kit papelaria criativa — 12 itens |
| Valor | R$ 89,90 |
| Rastreio | AA123456789BR |
| Chave Pix | contato@papelariahorizonte.com.br (mascarada: `co***@papelariahorizonte.com.br`) |

A assinatura digital ECDSA P-256 é calculada sobre a mensagem canônica
`entrega-verificada:v2|ev-20261209-demo1|Papelaria Horizonte (DEMO)|12345678000195|contato@papelariahorizonte.com.br|Ana Souza|Kit papelaria criativa — 12 itens|8990|AA123456789BR`.
A chave privada fica no cofre da loja (cifrada com a senha, PBKDF2 + AES-GCM); a verificação usa só a chave pública, que viaja no próprio link.
Trocar **qualquer** campo (por exemplo, o valor para 6769 — a taxa do golpe) invalida o selo: os testes (`src/lib/__tests__/orders.test.ts`) cobrem as 7 adulterações.

## Como rodar em 5 minutos

```bash
git clone https://github.com/ManoelVictorD/entrega-verificada.git
cd entrega-verificada
npm install
npm run dev      # abre em http://localhost:5173
```

Outros comandos:

```bash
npm test         # testes (Vitest + fast-check)
npm run lint     # ESLint
npm run typecheck
npm run build    # typecheck + build de produção (gera o PWA em dist/)
npm run console-check  # leitura real do console no Chromium headless (A39)
```

Requisitos: Node ≥ 24.24.0 (release de segurança de 09/dez/2026 — baseline A32).

## Stack

- **React 19 + Vite 6 + TypeScript** (strict) — interface.
- **Tailwind CSS 4** — design system próprio (verde-selo #14532D, papel creme #F7F3EA, tinta #23201A, dourado de selo #A16207; Fraunces + Inter).
- **Assinatura digital ECDSA P-256 (WebCrypto)** (`src/lib/signing.ts`) — a loja assina com a chave privada do cofre (`src/lib/keyvault.ts`, PBKDF2 100.000 iterações + AES-GCM) e qualquer um verifica com a chave pública do link; testado contra o `node:crypto` como oráculo.
- **Zod** — validação de toda entrada antes de qualquer uso.
- **Vitest + fast-check** — testes unitários, adversários e de propriedade.
- **vite-plugin-pwa** — PWA instalável e offline (o service worker só cacheia shell e assets públicos).
- **GitHub Pages** — deploy automático.

## Regras de segurança (as que protegem a decisão)

- **Selo = assinatura digital sobre os dados.** A assinatura cobre id, loja, CNPJ, chave Pix, cliente, produto, valor e rastreio. Dado alterado → selo inválido → página mostra o alerta em vez da chave Pix. Verificação fail-closed (assinatura ausente, curta ou malformada é falsa).
- **Fail-closed sempre.** Assinatura ausente, curta ou malformada é falsa; pedido não encontrado não mostra dado nenhum; veredito “seguro” nunca diz “100% seguro”.
- **Chave Pix mascarada na página pública.** A chave completa só existe no painel da loja; o cliente vê só o suficiente para reconhecer a chave dele (LGPD — minimização).
- **Nada sai do navegador.** Sem servidor, sem conta, sem analytics, sem chamada externa. O verificador de link analisa sem abrir o link.
- **Limites honestos:** a chave privada vive no cofre do navegador da loja nesta demo (em produção, no servidor); o rastreio é uma linha do tempo determinística (em produção, API oficial dos Correios); o verificador é heurístico. Tudo documentado em `THREAT-MODEL.md`.

## Fontes

- **ESET (07/12/2026)** — alerta sobre o golpe que clona o site dos Correios e cobra R$ 67,69 de “taxa” por Pix.
- **Correios** — formato S10 do código de rastreio (2 letras + 9 dígitos + 2 letras, padrão UPU) e rastreio oficial em `rastreamento.correios.com.br`.
- **Banco Central** — tipos de chave Pix (CPF, CNPJ, e-mail, telefone, aleatória/EVP).
- **Receita Federal** — dígitos verificadores do CNPJ (Módulo 11).
- **WebCrypto (ECDSA P-256 + SHA-256, PBKDF2, AES-GCM)** — padrões do navegador; a interoperabilidade com o `node:crypto` é testada como oráculo.
- **OWASP Top 10:2025** — A10 (falha fechada), A05 (injeção), A02 (configuração); mapa completo no `THREAT-MODEL.md`.
- **Canary token (A49):** tripwire de detecção — https://canarytokens.com/articles/waww05kite87rjwvztj07t7yv/contact.php — se alguém acessar essa URL, um alerta vai para o e-mail de monitoramento do mantenedor.

## Próximos passos / Roadmap

- [ ] Back-end opcional (Supabase): chave privada no servidor, pedidos no banco com RLS, link abrindo em qualquer aparelho — com a seção 2 da baseline aplicada integralmente.
- [ ] Consulta real à API oficial dos Correios para a linha do tempo do rastreio.
- [ ] Verificador de link com lista de reputação (Google Safe Browsing / PhishTank, tier gratuito) como segunda camada — sem tirar a heurística local.
- [ ] Histórico de verificações do cliente (local) e compartilhamento do veredito.
- [ ] Modo loja multi-usuário com papéis (só quem pode gerar link e girar a chave).
