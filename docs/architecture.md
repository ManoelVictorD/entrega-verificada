# Arquitetura — Entrega Verificada

> SaaS de demonstração 100% local. Nenhum servidor, nenhuma conta, nenhuma
> rede. O diagrama é curto porque o sistema é curto — a complexidade vive na
> assinatura HMAC e no verificador de link, não na infra.

## Visão geral

```
┌───────────────────────────── Navegador ─────────────────────────────┐
│                                                                      │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────────────────┐  │
│  │ Painel       │   │ Criar pedido │   │ Verificar (página do     │  │
│  │ da loja      │   │ (form + Zod) │   │ cliente, via #/verificar)│  │
│  └──────┬───────┘   └──────┬───────┘   └─────────────┬────────────┘  │
│         │                  │                         │               │
│         └─────────┬────────┴────────────┬────────────┘               │
│                   ▼                     ▼                          │
│         ┌──────────────────────────────────────────┐               │
│         │ src/lib/orders.ts — pedido + HMAC-SHA256  │               │
│         │ src/lib/sha256.ts — SHA-256/HMAC puros    │               │
│         │ src/lib/cnpj.ts · pix.ts · tracking.ts    │               │
│         │ src/lib/linkcheck.ts — verificador        │               │
│         └──────────────────┬───────────────────────┘               │
│                            ▼                                        │
│         ┌──────────────────────────────────────────┐               │
│         │ src/lib/store.ts — localStorage           │               │
│         │ (pedidos + perfil da loja + chave HMAC)   │               │
│         └──────────────────────────────────────────┘               │
│                                                                      │
│  PWA: service worker só cacheia shell e assets públicos (A29).      │
└──────────────────────────────────────────────────────────────────────┘
         GitHub Pages (deploy automático via Actions)
```

## Decisões (ADRs)

### ADR-1 — HMAC-SHA256 em TypeScript puro, não WebCrypto

**Contexto:** a assinatura do link precisa ser síncrona (gerar o link no
submit do formulário, verificar ao abrir a página) e testável em qualquer
ambiente (navegador, jsdom, Node).

**Decisão:** SHA-256 + HMAC implementados em TypeScript puro a partir do
FIPS 180-4 / RFC 2104, sem dependência.

**Consequências:** o código é auditável e testado contra os vetores oficiais
(FIPS 180-4, RFC 4231) e contra o `node:crypto` como oráculo. Não é
criptografia inventada — é o algoritmo padrão, implementado da especificação.
Em produção, a mesma função roda no servidor (a chave nunca sai dele).

### ADR-2 — Assinatura curta de 32 hex (16 bytes)

**Contexto:** o link vai no WhatsApp — precisa ser curto o bastante para
copiar e colar sem quebrar.

**Decisão:** a assinatura do link usa os primeiros 32 caracteres hex do
HMAC-SHA256 (128 bits). É o suficiente contra falsificação (2^128) e mantém
o link legível.

**Consequências:** a verificação interna continua comparando os 32 hex em
tempo constante. Documentado no THREAT-MODEL §5.1.

### ADR-3 — Chave HMAC no navegador (demo) — com rotação

**Contexto:** sem back-end, não há onde guardar a chave senão no navegador
da loja.

**Decisão:** a chave (32 bytes aleatórios) é gerada no primeiro uso e guardada
no localStorage; o painel tem rotação em 1 clique (com confirmação e aviso de
que os links antigos deixam de validar).

**Consequências:** a demo funciona sem servidor, mas a chave não resiste a
quem tem o aparelho — declarado no THREAT-MODEL §8 e no README. O roadmap
(back-end) move a chave para o servidor sem mudar o formato do link.

### ADR-4 — Verificador de link heurístico e local

**Contexto:** o cliente precisa de um veredito antes de clicar — sem abrir o
link e sem enviar nada a servidor nenhum.

**Decisão:** 10 sinais, placar 0–100, vereditos golpe (≥ 60) / suspeito (≥ 30)
/ seguro, com cada motivo em linguagem simples.

**Consequências:** sem lista de reputação, um domínio novo e limpo pode ser
golpe — o veredito “seguro” nunca promete 100%. A segunda camada (Safe
Browsing / PhishTank) está no roadmap.

### ADR-5 — Sem dependência externa de runtime

**Contexto:** CSP restritiva e console silencioso (A39) ficam frágeis com CDN.

**Decisão:** zero script, fonte ou imagem de terceiros — tudo é empacotado
localmente (fontes via @fontsource, ícones gerados no build).

**Consequências:** a CSP pode ser `default-src 'self'` sem exceção; nenhum
`style` inline (a barra de risco é SVG com atributo `width`); nenhum
`dangerouslySetInnerHTML`.

### ADR-6 — localStorage em vez de IndexedDB

**Contexto:** os dados são pequenos (pedidos + perfil + chave) e a leitura é
síncrona na abertura da página de verificação.

**Decisão:** localStorage com validação por schema na leitura (dado corrompido
é ignorado, nunca quebra o app).

**Consequências:** mais simples que Dexie para este volume; a migração para
banco (roadmap) não muda a interface do `store.ts` para as telas.

## Fluxos

### Gerar o link verificado

```
Formulário → Zod (CNPJ, Pix, rastreio, valor) → orderSchema → salva no
localStorage → signOrder(chave, pedido) → link #/verificar?pid=…&sig=… →
mensagem do WhatsApp pronta para copiar.
```

### Verificar (cliente)

```
Abre o link → busca o pedido pelo id → verifyOrderSignature(chave, pedido,
sig) → selo válido (mostra tudo, Pix mascarada) OU alerta (esconde a Pix,
diz o que fazer).
```

### Verificar link suspeito

```
Cola o link → checkLink (10 sinais, sem abrir) → veredito + placar +
motivos em linguagem simples + o que fazer se for golpe.
```

## Estrutura

```
entrega-verificada/
├── src/
│   ├── App.tsx            roteador por hash + concha (cabeçalho, abas, rodapé)
│   ├── main.tsx           frame-buster + fontes + montagem do React
│   ├── index.css          design system (verde-selo, papel, Fraunces/Inter)
│   ├── components/ui.tsx  Selo, Card, Field, botões
│   ├── pages/             Painel · CriarPedido · Verificar · VerificadorLink · ComoFunciona
│   └── lib/
│       ├── sha256.ts      SHA-256 + HMAC-SHA256 puros (FIPS 180-4 / RFC 2104)
│       ├── cnpj.ts        CNPJ/CPF (Módulo 11) + formatação
│       ├── pix.ts         tipos de chave Pix + mascaramento
│       ├── tracking.ts    formato S10 + linha do tempo determinística
│       ├── linkcheck.ts   verificador de link suspeito (10 sinais)
│       ├── orders.ts      pedido, assinatura, máquina de estados, WhatsApp
│       ├── store.ts       localStorage (pedidos, perfil, chave HMAC)
│       └── __tests__/     sha256 · validators · linkcheck · orders
├── scripts/console-check.mjs   leitura real do console (A39)
├── docs/                  architecture · THREAT-MODEL · TESTE-ADVERSARIO · INCIDENT-RESPONSE
└── .github/workflows/     ci · pages · scorecard · uptime + actions.lock
```

## Testes

| Camada | Arquivo | O que cobre |
| ------ | ------- | ----------- |
| Criptografia | `src/lib/__tests__/sha256.test.ts` | Vetores FIPS 180-4, RFC 4231, oráculo `node:crypto`, comparação em tempo constante |
| Validadores | `src/lib/__tests__/validators.test.ts` | CNPJ/CPF, 5 tipos de Pix + máscara, formato S10, linha do tempo determinística |
| Verificador | `src/lib/__tests__/linkcheck.test.ts` | Golpe real (R$ 67,69), typosquatting, encurtador, http, IP, “@”, punycode, subdomínio falso |
| Pedido | `src/lib/__tests__/orders.test.ts` | 7 adulterações quebram o selo, fail-closed, máquina de estados, fast-check |
| Console | `scripts/console-check.mjs` | 0 mensagens no Chromium headless (4 abas, selo válido + adulterado, verificador, criar pedido) |
