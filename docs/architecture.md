# Arquitetura — Entrega Verificada

> SaaS de demonstração 100% local. Nenhum servidor, nenhuma conta, nenhuma
> rede. O diagrama é curto porque o sistema é curto — a complexidade vive na
> assinatura digital e no verificador de link, não na infra.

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
│         │ src/lib/orders.ts — pedido + assinatura │               │
│         │ src/lib/signing.ts — ECDSA P-256 (WebCrypto)│              │
│         │ src/lib/keyvault.ts — cofre (PBKDF2+AES-GCM)│              │
│         │ src/lib/cnpj.ts · pix.ts · tracking.ts    │               │
│         │ src/lib/linkcheck.ts — verificador        │               │
│         └──────────────────┬───────────────────────┘               │
│                            ▼                                        │
│         ┌──────────────────────────────────────────┐               │
│         │ src/lib/store.ts — localStorage           │               │
│         │ (pedidos + perfil; a privada vive cifrada │               │
│         │  no cofre — keyvault.ts)                  │               │
│         └──────────────────────────────────────────┘               │
│                                                                      │
│  PWA: service worker só cacheia shell e assets públicos (A29).      │
└──────────────────────────────────────────────────────────────────────┘
         GitHub Pages (deploy automático via Actions)
```

## Decisões (ADRs)

### ADR-1 — Assinatura digital ECDSA P-256 (WebCrypto), não HMAC

**Contexto:** no HMAC, quem verifica precisa do mesmo segredo de quem assina
— e o segredo da loja teria que viver no navegador (o CodeQL apontou:
`clear-text-storage-of-sensitive-data`, v1.0.0). Com ECDSA, a loja assina
com a chave privada e qualquer um verifica com a chave pública, que viaja no
próprio link e não é segredo.

**Decisão:** ECDSA P-256 + SHA-256 via WebCrypto (`src/lib/signing.ts`);
a privada vive cifrada no cofre (`src/lib/keyvault.ts`: PBKDF2 600.000
iterações + AES-GCM, só o texto cifrado no localStorage); o link carrega
`sig` (base64url, 88 caracteres) + `pub` (base64url do JSON {x, y}).

**Consequências:** a verificação não precisa de segredo nenhum no navegador
do cliente; a assinatura é assíncrona (o submit do formulário e a página de
verificação aguardam a WebCrypto); o código é testado contra o `node:crypto`
como oráculo (assinar no Node verifica no app e vice-versa). Não é
criptografia inventada — são os padrões do WebCrypto. Em produção, a privada
vive no servidor e a verificação (chave pública no link) não muda.

### ADR-2 — Assinatura de 64 bytes em base64url (88 caracteres)

**Contexto:** o link vai no WhatsApp — precisa ser curto o bastante para
copiar e colar sem quebrar.

**Decisão:** a assinatura ECDSA (64 bytes) viaja em base64url (88 caracteres)
e a chave pública como base64url do JSON {x, y} (~130 caracteres). O link
fica com ~300 caracteres — longo, mas funciona no WhatsApp.

**Consequências:** a verificação é fail-closed (assinatura ausente, curta ou
malformada é falsa). Documentado no THREAT-MODEL §5.1.

### ADR-3 — Cofre com senha no navegador (demo) — com rotação

**Contexto:** sem back-end, não há onde guardar a chave privada senão no
navegador da loja — e ela não pode ficar em texto claro.

**Decisão:** a loja cria uma senha (mínimo 8 caracteres); a privada é cifrada
com AES-GCM e a chave de cifra é derivada da senha por PBKDF2 (600.000
iterações, SHA-256). No localStorage ficam só sal, IV e texto cifrado. A
privada decifrada vive só na memória da sessão (bloqueia ao fechar a aba).
O painel tem rotação (com confirmação e aviso de que os links antigos deixam
de validar) e os pedidos demo são pré-assinados fora do repositório com uma
chave demo cuja privada foi descartada (`src/lib/demo.ts`).

**Consequências:** a demo funciona sem servidor e resiste a quem copiar o
localStorage (sem a senha, o cofre não abre) — declarado no THREAT-MODEL §8
e no README. O roadmap (back-end) move a privada para o servidor sem mudar
o formato do link nem a verificação.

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
Cofre desbloqueado (senha) → Formulário → Zod (CNPJ, Pix, rastreio, valor)
→ orderSchema → signOrder(privada, pedido) → salva no localStorage (pedido
+ sig + pub) → link #/verificar?d=<payload assinado completo> → mensagem do WhatsApp
pronta para copiar.
```

### Verificar (cliente)

```
Abre o link → busca o pedido pelo id → verifyOrderSignature(pub, pedido,
sig) com a chave pública do link (sem segredo) → selo válido (mostra tudo,
Pix mascarada) OU alerta (esconde a Pix, diz o que fazer).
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
│       ├── signing.ts     ECDSA P-256 (WebCrypto) + base64url
│       ├── keyvault.ts    cofre: PBKDF2 100k + AES-GCM (privada cifrada)
│       ├── demo.ts        pedidos demo pré-assinados (chave pública demo)
│       ├── cnpj.ts        CNPJ/CPF (Módulo 11) + formatação
│       ├── pix.ts         tipos de chave Pix + mascaramento
│       ├── tracking.ts    formato S10 + linha do tempo determinística
│       ├── linkcheck.ts   verificador de link suspeito (10 sinais)
│       ├── orders.ts      pedido, assinatura, máquina de estados, WhatsApp
│       ├── store.ts       localStorage (pedidos + sig + pub, perfil)
│       └── __tests__/     signing · keyvault · validators · linkcheck · orders
├── scripts/console-check.mjs   leitura real do console (A39)
├── docs/                  architecture · THREAT-MODEL · TESTE-ADVERSARIO · INCIDENT-RESPONSE
└── .github/workflows/     ci · pages · scorecard · uptime + actions.lock
```

## Testes

| Camada | Arquivo | O que cobre |
| ------ | ------- | ----------- |
| Criptografia | `src/lib/__tests__/signing.test.ts` + `keyvault.test.ts` | Oráculo `node:crypto` (assinar no Node verifica no app e vice-versa), nada em texto claro no localStorage, senha errada não desbloqueia, rotação invalida a antiga |
| Validadores | `src/lib/__tests__/validators.test.ts` | CNPJ/CPF, 5 tipos de Pix + máscara, formato S10, linha do tempo determinística |
| Verificador | `src/lib/__tests__/linkcheck.test.ts` | Golpe real (R$ 67,69), typosquatting, encurtador, http, IP, “@”, punycode, subdomínio falso |
| Pedido | `src/lib/__tests__/orders.test.ts` | adulterações (incl. status/data) quebram a assinatura; atacante com chave própria não confirma a loja, fail-closed, máquina de estados, fast-check |
| Console | `scripts/console-check.mjs` | 0 mensagens no Chromium headless (4 abas, assinatura consistente + adulterada, verificador, cofre criado, pedido criado e verificado) |
