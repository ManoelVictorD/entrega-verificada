# Entrega Verificada

[![CI](https://github.com/ManoelVictorD/entrega-verificada/actions/workflows/ci.yml/badge.svg)](https://github.com/ManoelVictorD/entrega-verificada/actions/workflows/ci.yml)
[![Pages](https://github.com/ManoelVictorD/entrega-verificada/actions/workflows/pages.yml/badge.svg)](https://github.com/ManoelVictorD/entrega-verificada/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-seal.svg)](LICENSE)

**A loja prova que é ela — com fingerprint conferido fora do link, antes de você pagar.**

> Use no ar: **https://manoelvictord.github.io/entrega-verificada/** · também instalável como app (PWA) no celular.

## A dor

Golpistas clonam o site dos Correios e cobram **R$ 67,69 de “taxa” por Pix** para “liberar” uma encomenda (alerta da ESET, 07/12/2026). O link chega por WhatsApp ou SMS, com a aparência do site oficial — e o cliente não tem como saber se o link de rastreio que recebeu veio da loja ou do golpe. A loja honesta, por sua vez, não tem como provar que é real.

O **Entrega Verificada** resolve isso com uma página de entrega verificada por pedido: a loja gera um link com o **pedido assinado inteiro** (assinatura digital ECDSA sobre marca + CNPJ + rastreio + status + chave Pix) e compartilha no WhatsApp — o link abre em qualquer aparelho. A assinatura prova que os dados não foram alterados depois de assinados; a **identidade da loja** só fecha quando o cliente confere o **fingerprint SHA-256 da chave** com o publicado num canal oficial da loja. Sem essa conferência, a página diz “assinatura consistente, loja não confirmada” e não mostra a chave Pix. E quem recebeu um link suspeito — sem pedido — cola no **verificador de link** e recebe o veredito em linguagem simples.

## O que a v1 faz

- **Painel da loja** — pedidos com status (máquina de estados: criado → postado → em trânsito → saiu para entrega → entregue), estatísticas, dados da loja (nome, CNPJ validado, chave Pix) e o cofre da chave de assinatura (senha da loja + rotação).
- **Criar pedido** — formulário com validação de tudo antes de gerar o link: CNPJ com dígitos verificadores, chave Pix (CPF, CNPJ, e-mail, telefone ou aleatória), código de rastreio no formato S10 dos Correios e valor em centavos inteiros. Gera o link verificado + a mensagem pronta para o WhatsApp.
- **Página pública de verificação** — o que o cliente vê: o veredito em dois níveis (assinatura consistente × loja confirmada pelo fingerprint; alerta vermelho quando a assinatura não bate), dados do pedido e da loja, linha do tempo do rastreio, link para o rastreio oficial dos Correios e a chave Pix **mascarada, só após a loja ser confirmada**. Se qualquer dado for alterado, a assinatura quebra.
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

Os pedidos demo foram pré-assinados no formato legado (v2) e verificam como **legados** (status/data fora da assinatura, sinalizado na tela). Pedidos novos assinam a mensagem canônica v3 — JSON de array com todos os campos exibidos, inclusive status e data de criação, sem ambiguidade de separador. A chave privada fica no cofre da loja (cifrada com a senha, PBKDF2 600.000 iterações + AES-GCM, senha mínima de 12 caracteres; cofre antigo migra sozinho ao desbloquear); a verificação usa só a chave pública, que viaja no payload do link.
Trocar **qualquer** campo (por exemplo, o valor para 6769 — a taxa do golpe, ou o status para “entregue”) quebra a assinatura: os testes (`src/lib/__tests__/orders.test.ts`) cobrem as adulterações, o atacante com par de chaves próprio e o payload completo no link.

## Como rodar em 5 minutos

```bash
git clone https://github.com/ManoelVictorD/entrega-verificada.git
cd entrega-verificada
npm ci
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
- **Assinatura digital ECDSA P-256 (WebCrypto)** (`src/lib/signing.ts`) — a loja assina com a chave privada do cofre (`src/lib/keyvault.ts`, PBKDF2 600.000 iterações + AES-GCM, migração do cofre legado) e qualquer um verifica com a chave pública do link; testado contra o `node:crypto` como oráculo.
- **Zod** — validação de toda entrada antes de qualquer uso.
- **Vitest + fast-check** — testes unitários, adversários e de propriedade.
- **vite-plugin-pwa** — PWA instalável e offline (o service worker só cacheia shell e assets públicos).
- **GitHub Pages** — deploy automático.

## Regras de segurança (as que protegem a decisão)

- **Assinatura ≠ identidade.** A assinatura (v3, JSON canônico) cobre id, loja, CNPJ, chave Pix, cliente, produto, valor, rastreio, status e data. Dado alterado → assinatura inválida → alerta e Pix escondida. Assinatura válida sem fingerprint conferido = “assinatura consistente, loja não confirmada” (um golpista com chave própria também assina). A loja publica o fingerprint da chave no canal oficial; o cliente confere na página; só então a loja é confirmada e a Pix aparece. Verificação fail-closed.
- **Fail-closed sempre.** Assinatura ausente, curta ou malformada é falsa; pedido não encontrado não mostra dado nenhum; veredito “seguro” nunca diz “100% seguro”.
- **Chave Pix mascarada na página pública.** A chave completa só existe no painel da loja; o cliente vê só o suficiente para reconhecer a chave dele (LGPD — minimização).
- **Nada sai do navegador.** Sem servidor, sem conta, sem analytics, sem chamada externa. O verificador de link analisa sem abrir o link.
- **Limites honestos:** sem a loja publicar o fingerprint num canal oficial e sem o cliente conferir, não há confirmação de identidade — só consistência. A chave privada vive no cofre do navegador da loja nesta demo (em produção, no servidor); o rastreio é uma linha do tempo determinística (em produção, API oficial dos Correios); o verificador é heurístico; links legados (v2) não cobrem status/data. Tudo documentado em `THREAT-MODEL.md`.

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


Matriz de camadas de testes (baseline A65): [docs/MATRIZ-TESTES.md](docs/MATRIZ-TESTES.md).

## Como usar

```bash
npm ci --ignore-scripts
npm run dev
```

Testes: rode a suíte do repositório antes de qualquer mudança (comando no `package.json`/CI). Contribuição: veja `CONTRIBUTING.md`.
