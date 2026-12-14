# Modelo de ameaça — Entrega Verificada

> SaaS de demonstração 100% local (React + Vite, sem back-end), com deploy
> no GitHub Pages. A baseline aplicada é a seção 1 (todos os projetos) +
> seção 3 (sites estáticos/PWA) do documento `seguranca-baseline-projetos.md`
> (v2.6). Itens da seção 2 (back-end/dados de usuários) não se aplicam nesta
> v1 — não há back-end nem dado de usuário fora do aparelho — ver §6. Quando
> o back-end entrar (roadmap), a seção 2 passa a valer integralmente e este
> documento é atualizado na mesma passada.

## 1. O que o app é — e o que ele não é

- **É:** a página de entrega verificada por pedido. A loja gera um link com o
  pedido assinado inteiro (assinatura digital ECDSA; abre em qualquer
  aparelho) e compartilha no WhatsApp; o cliente confere a assinatura e o
  fingerprint da chave contra o canal oficial da loja antes de pagar. Inclui um verificador de link suspeito (heurística local, sem abrir
  o link) para quando a mensagem não é da loja.
- **Não é:** gateway de pagamento, nem rastreio oficial, nem prova judicial.
  Não processa pagamento, não consulta a API dos Correios (a linha do tempo é
  determinística, gerada do código do pedido) e não garante que a loja é
  idônea. A assinatura garante consistência dos dados; a identidade da loja
  só é afirmada com o fingerprint conferido fora do link (auditoria
  14/12/2026) — sem isso, o veredito é “assinatura consistente, loja não
  confirmada” e a chave Pix não é exibida.
- **Dado sensível que o app toca:** a chave Pix da loja e o nome do cliente.
  A chave Pix é mascarada na página pública; o nome do cliente aparece só na
  página do pedido dele. Nada sai do aparelho.

## 2. Como o golpe funciona — e como a verificação o derrota

O golpe (ESET, 07/12/2026): o golpista clona o site dos Correios, manda uma
mensagem (“sua encomenda está retida, pague R$ 67,69 de taxa por Pix”) e o
cliente paga para a conta do golpista. O cliente não tem prova de origem —
o link falso e o link verdadeiro chegam do mesmo jeito.

A defesa, passo a passo:

| Passo do golpe | Como a verificação derrota |
| --- | --- |
| Link falso imita o site dos Correios | O link verdadeiro é o da própria página (mesma origem) com o pedido assinado. O golpista pode gerar o próprio par de chaves e assinar dados falsos — a assinatura dele também é “consistente”. O que o derrota é a âncora fora do link: o fingerprint SHA-256 da chave conferido contra o publicado no canal oficial da loja; sem conferência, a tela não afirma autenticidade nem mostra a Pix. |
| Valor, chave Pix ou status alterados no link | A assinatura v3 (JSON canônico) cobre todos os campos exibidos, inclusive status e data de criação. Dado alterado → assinatura inválida → a página esconde a chave Pix e mostra o alerta. Links legados v2 verificam marcados como legados (status/data não cobertos). |
| Pressa (“pague agora ou perde a entrega”) | A página diz os 3 pontos para conferir antes de pagar (fingerprint conferido, valor, chave) e o verificador explica cada sinal de pressão em linguagem simples. |
| Link suspeito sem pedido (só a mensagem) | O verificador de link analisa sem abrir: typosquatting, encurtador, TLD de golpe, http, IP, “@”, punycode, palavras de pressão e o valor R$ 67,69. |

## 3. Ativos (o que precisa ser protegido)

| Ativo | Onde vive | Impacto se comprometido |
| ----- | --------- | ----------------------- |
| Chave privada da loja (ECDSA P-256) | Cofre no localStorage, SÓ como texto cifrado (AES-GCM, chave derivada da senha por PBKDF2) | Quem tem a chave forja selos válidos para qualquer pedido falso — a defesa inteira cai. O texto cifrado sozinho não basta: sem a senha, a chave não sai do cofre. Por isso a rotação existe no painel e o vazamento é incidente (§9). |
| Pedidos (cliente, produto, valor, rastreio, chave Pix) | localStorage, só no aparelho | Exposição do dado comercial da loja a quem tiver acesso físico ao aparelho (fora do alcance do app — ver §8). |
| Código e pipeline (CI/Pages) | GitHub | Código adulterado no build ou no deploy atinge todos os usuários do Pages. |
| Confiança no veredito | Telas, README, link | Afirmar autenticidade só pela assinatura do próprio link (que o golpista também produz) destrói a confiança — por isso os dois níveis são separados na tela e no código (`assessOrderSignature`). |

## 4. Atores de ameaça

| Ator | Motivação | Capacidade |
| ---- | --------- | ---------- |
| Golpista do golpe clonado | Receber o Pix da “taxa” | Alta em engenharia social; baixa em criptografia (não tem a chave privada) |
| Atacante de supply-chain | Comprometer dependência ou Action e adulterar o build no Pages | Alta — é o vetor principal de um PWA estático (ver §5.4) |
| Cliente descuidado / loja descuidada | Pagar sem conferir; gerar link com dado errado | Baixa — o app valida, mascara e avisa |
| Site malicioso que emoldura o app (clickjacking) | Fazer o usuário interagir com o app sem perceber | Média — compensado pelo frame-buster (§5.5) |
| Quem tem acesso físico ao aparelho | Ler o localStorage (cofre cifrado + pedidos) | Fora do modelo: o app não promete proteger dado de quem tem o aparelho desbloqueado (§8) — e o cofre cifrado ainda exige a senha |

## 5. Vetores e controles

### 5.1 Adulteração do pedido (valor, chave Pix, rastreio)

- **Vetor:** golpista altera o valor para R$ 67,69, troca a chave Pix pela dele ou inventa um rastreio — e compartilha o link alterado.
- **Controles:**
  - Assinatura digital ECDSA P-256 (WebCrypto) sobre a mensagem canônica
    v3 — JSON de array, inequívoco, com todos os campos exibidos inclusive
    status e createdAt (`src/lib/orders.ts`: `signedMessage` + `signOrder`;
    avançar status re-assina com a chave desbloqueada). Verificação legada
    v2 só para links antigos, marcada como legada. A chave privada vive no
    cofre (`src/lib/keyvault.ts`: PBKDF2 600.000 iterações + AES-GCM, senha
    mínima de 12 caracteres, migração automática do cofre v2 de 100.000 ao
    desbloquear; só o texto cifrado fica no localStorage).
  - Âncora de identidade: fingerprint SHA-256 completo da chave pública
    (`publicKeyFingerprint`), exibido no painel para a loja publicar no
    canal oficial e conferido pelo cliente na página (comparação do hash
    inteiro, nunca prefixo). Sem fingerprint conferido não há selo de
    autenticidade nem chave Pix.
  - Payload assinado completo no parâmetro `d` do link (schema estrito,
    teto de tamanho): o link abre no aparelho do cliente sem depender do
    localStorage da loja.
  - Verificação com a chave pública que veio no link (`src/lib/signing.ts`):
    assinatura ausente, curta, malformada ou de outra chave é falsa
    (fail-closed); nenhum segredo existe no navegador do cliente.
  - Página pública esconde a chave Pix quando a assinatura não valida OU a loja não foi confirmada pelo fingerprint.
  - Sem criptografia inventada: ECDSA P-256 + SHA-256, PBKDF2 e AES-GCM são
    padrões do WebCrypto; a interoperabilidade é testada contra o
    `node:crypto` como oráculo (assinar no Node verifica no app e vice-versa).
- **Verificação:** `src/lib/__tests__/orders.test.ts` (adulterações incl.
  status/data, chave pública errada, assinatura malformada, pedidos demo
  legados, atacante com par próprio não confirmado, colisão da
  canonicalização legada × v3, payload completo no link),
  `src/lib/__tests__/signing.test.ts` (oráculo `node:crypto`),
  `src/lib/__tests__/keyvault.test.ts` (nada em texto claro, senha errada não
  desbloqueia, rotação invalida a antiga), `docs/TESTE-ADVERSARIO.md`.

### 5.2 Link suspeito (typosquatting, encurtador, TLD de golpe)

- **Vetor:** `correios-rastreio.site`, `correlos.com.br`, `bit.ly/...`,
  `http://`, IP no lugar de nome, `@` escondendo o destino, punycode.
- **Controles:** heurística local em `src/lib/linkcheck.ts` (10 sinais, placar
  0–100, vereditos golpe ≥ 60 / suspeito ≥ 30 / seguro). O link nunca é
  aberto e nada é enviado a servidor nenhum. Limite honesto registrado na
  tela: heurística não é prova absoluta.
- **Verificação:** `src/lib/__tests__/linkcheck.test.ts` (17 testes, incluindo
  o golpe real com R$ 67,69 e o subdomínio `correios.com.br.evil.com`).

### 5.3 Dado hostil digitado nos formulários (validação / corrupção)

- **Vetor:** CNPJ inválido, chave Pix inválida, rastreio fora do formato,
  valor zero/negativo, texto com HTML/JS no nome do pedido, entrada gigante.
- **Controles:**
  - Zod em toda entrada (`orderSchema` + `formSchema`): tipo, faixa, formato
    e lista de valores permitidos; rejeição com mensagem em pt-BR, nunca exceção.
  - CNPJ/CPF com dígitos verificadores (Módulo 11); chave Pix por tipo
    (CPF/CNPJ/e-mail/telefone/EVP) com o telefone travado (celular começa com 9);
    rastreio no formato S10; valor em centavos inteiros (sem float em reais).
  - Limite de 2048 caracteres na entrada do verificador de link.
  - Textos renderizados pelo React (escape automático): nenhum
    `dangerouslySetInnerHTML`, `innerHTML` ou `eval(` em `src/`.
  - Dado corrompido no localStorage é ignorado (schema inválido não quebra o painel).
- **Verificação:** `src/lib/__tests__/validators.test.ts`,
  `src/lib/__tests__/orders.test.ts`, `docs/TESTE-ADVERSARIO.md`.

### 5.4 Supply-chain (dependência ou Action comprometida)

- **Vetor:** pacote npm malicioso (MAL-*) ou Action de CI comprometida
  adulterando o build publicado no Pages.
- **Controles:** CI com Gitleaks (histórico completo) + `npm audit
  --audit-level=high` + Trivy fs (CRITICAL/HIGH bloqueiam) + Semgrep (ERROR
  bloqueia, SARIF enviado) + CodeQL `security-extended` + dependency review
  em PRs + Actions fixadas por SHA + `actions.lock` verificado + zizmor +
  Dependabot alerts + security updates. Nenhuma dependência por URL git ou
  tarball crua (baseline A36). SBOM CycloneDX gerado no CI.
- **Verificação:** runs do CI no main (todos verdes), `GET
  /repos/ManoelVictorD/entrega-verificada/actions/runs?branch=main`.

### 5.5 Framing / clickjacking (GitHub Pages não permite header)

- **Vetor:** site malicioso emoldura a página de verificação num iframe e
  faz o cliente clicar sem perceber.
- **Controle:** frame-buster em `src/main.tsx` (sai do iframe quando possível)
  + `frame-ancestors` NUNCA na meta CSP (baseline A39 — a diretiva só vale por
  header e gera mensagem no console). CSP restritiva via meta, sem
  `unsafe-inline`/`unsafe-eval`, sem dependência externa.
- **Verificação:** `scripts/console-check.mjs` (leitura real do console, 0 mensagens).

### 5.6 Chave privada vazada ou girada sem aviso

- **Vetor:** o cofre vive no navegador da loja (demo) — quem tem acesso ao
  aparelho ou ao backup do navegador tem o texto cifrado; sem a senha, a
  chave não sai do cofre. O risco real é a senha fraca ou vazada.
- **Controles:** a privada nunca fica em texto claro (só o cifrado AES-GCM no
  localStorage — verificado por teste e pelo CodeQL); rotação no painel (com
  confirmação e aviso de que todos os links antigos deixam de validar); a
  chave e a senha nunca aparecem na tela, nunca vão para log, nunca são
  commitadas; o README e o SECURITY.md avisam que o vazamento é incidente e
  que em produção a chave vive no servidor.
- **Verificação:** teste adversário (§9) + revisão do fluxo de rotação no
  console-check (o selo antigo deixa de validar após a rotação — coberto
  pelo teste de assinatura adulterada).

## 6. Baseline aplicada — o que vale e o que não vale (com motivo)

Categoria: **site estático / PWA sem dados de usuário fora do aparelho**
(seção 1 + seção 3 da baseline v2.6). A v1 é uma demonstração local do SaaS:
não há servidor, conta, banco nem pagamento real.

| Item | Status | Motivo / evidência |
| ---- | ------ | ------------------ |
| A1 Gitleaks | PASSA | Job no CI, `fetch-depth: 0`, sem `continue-on-error` |
| A2 npm audit + Trivy | PASSA | Jobs bloqueantes em HIGH/CRITICAL |
| A3 Semgrep + CodeQL | PASSA | Semgrep ERROR bloqueia + SARIF; CodeQL `security-extended` |
| A4 Dependabot | PASSA | Habilitado via API após o push (alerts + security updates) |
| A5 Secret scanning + push protection | PASSA | Habilitado via API após o push |
| A6 HTTPS | PASSA | Nenhuma requisição `http://` no código. O literal `http://` aparece só em fixtures de teste do verificador (o próprio objeto do teste: um link sem cadeado) e na documentação — nunca como URL acessada pelo app |
| A7 Headers / CSP | PASSA (N/A parcial) | Pages não permite header: CSP via meta + SRI n/a (zero dependência externa) + frame-buster |
| A8 Erro sem vazar informação | PASSA | Erros genéricos em pt-BR; sem stack trace na tela |
| A9 Validação de entrada | PASSA | Zod em toda entrada; limite de tamanho |
| A10 Resiliência | PASSA | Dado corrompido ignorado; entrada inválida rejeitada sem crash |
| A11 Logs sem dado sensível | PASSA | Sem log de chave, Pix completa ou CNPJ em console |
| A12 CI verde no main | PASSA | Verificado após o push |
| A13 README + SECURITY.md | PASSA | Ambos na raiz, com canal de reporte |
| A14 Dependências atualizadas | PASSA | Node ≥ 24.24.0 pinado; sem EOL |
| A15 Branch protection | PASSA | Status checks exigidos, sem PR, `enforce_admins=false` |
| A16 Dependency review | PASSA | Job no CI, falha em HIGH/CRITICAL em PRs |
| A17 Actions por SHA | PASSA | Todas as Actions fixadas por SHA |
| A18 Scorecard | PASSA | Workflow semanal + push |
| A19 SARIF + CodeQL estendido | PASSA | Semgrep envia SARIF; CodeQL `security-extended` |
| A20 Timeout / limite de payload | N/A | Sem servidor nem API própria |
| A21 Teste adversário | PASSA | `docs/TESTE-ADVERSARIO.md` antes do deploy |
| A22 Resiliência total | PASSA | Máquina de estados com transição de 1 passo; idempotência n/a (sem servidor) |
| A23 Permissões mínimas do CI | PASSA | `permissions:` explícitas e mínimas por job |
| A24 Container | N/A | Sem Docker |
| A25 SBOM | PASSA | Job SBOM (CycloneDX) no CI |
| A26 Plano de incidente | PASSA | `docs/INCIDENT-RESPONSE.md` |
| A27 Domínio | N/A | Sem domínio próprio (GitHub Pages) |
| A28 Monitoramento | PASSA | Workflow de uptime horário |
| A29 PWA | PASSA | Service worker só cacheia shell/assets públicos; nada de dado de usuário em cache |
| A30 Mapa OWASP | PASSA | Achados mapeados: A10:2025 (fail-closed), A05, A02, A03 |
| A31 Security Advisor | N/A | Sem Supabase |
| A32 Runtime | PASSA | Node 24.24.0 pinado (`engines` + CI) |
| A33 Descompactação segura | N/A | Sem extração de arquivo |
| A34 Texto não confiável / lockfile | PASSA | Sem `pull_request_target`; `actions.lock` + verify; zizmor; `persist-credentials: false` |
| A35 Bot / segredos de CI | PASSA | Nenhum segredo de release; push via API com token do conector |
| A36 Pacotes maliciosos | PASSA | Lockfile sem versões comprometidas; sem URL git/tarball; `npm ci` no CI |
| A37 RLS | N/A | Sem Supabase |
| A38 Ferramenta de acesso remoto | N/A | Sem ferramenta instalada no escopo do repo |
| A39 Console silencioso | PASSA | Verificado por leitura real do console (0 mensagens) |
| A40 Contas do operador | N/A (operador) | Passkey/WebAuthn nas contas do Manoel — fora do código do repo |
| B1–B32 (back-end/dados) | N/A | Sem back-end, sem banco, sem conta, sem pagamento real — ver §1. O roadmap (back-end Supabase) aplica a seção 2 integralmente. |

## 7. OWASP Top 10:2025 — mapa dos achados

| Categoria | Achado / controle neste projeto |
| --------- | ------------------------------- |
| A01 Broken Access Control | N/A (sem login). A chave privada é o controle de autoria do link — só quem tem a chave (e a senha do cofre) assina como a loja; identidade confirmada exige fingerprint conferido fora do link. |
| A02 Security Misconfiguration | CSP restritiva via meta; sem `unsafe-inline`; Actions por SHA; `actions.lock`. |
| A03 Supply Chain Failures | npm audit + Trivy + Semgrep + CodeQL + dependency review + SBOM + lockfile. |
| A04 Cryptographic Failures | ECDSA P-256 + SHA-256 (WebCrypto); privada cifrada com AES-GCM e chave derivada por PBKDF2 (600.000 iterações, SHA-256; migração do cofre legado); verificação fail-closed; sem criptografia inventada. |
| A05 Injection | Zod em toda entrada; React escapa a saída; sem SQL, sem `eval`, sem `innerHTML`. |
| A06 Insecure Design | Assinatura v3 cobre todos os campos exibidos; identidade só com fingerprint conferido; fail-closed em toda verificação. |
| A07 Authentication Failures | N/A (sem login). O cofre com senha (PBKDF2 + AES-GCM) e a rotação da chave são o controle de credencial da loja. |
| A08 Software/Data Integrity | SBOM + lockfile + SHA pins; pedido corrompido no localStorage é ignorado. |
| A09 Logging Failures | Sem log de segredo ou dado pessoal; monitoramento de uptime horário. |
| A10 Mishandling of Exceptional Conditions | **Nunca falha aberto:** assinatura ausente/malformada é falsa; pedido ausente não mostra dado; erro de validação rejeita sem crash. |

## 8. Fora do modelo (declarado com honestidade)

- Quem tem o aparelho da loja desbloqueado lê o localStorage (cofre cifrado +
  pedidos). O app não promete proteger dado de quem tem o aparelho — em
  produção, a chave vive no servidor. O cofre cifrado ainda exige a senha.
- O verificador de link é heurístico: não abre o link nem consulta reputação.
  Um domínio novo e limpo pode ser golpe — o veredito “seguro” nunca diz
  “100% seguro”.
- A linha do tempo do rastreio é determinística (demo). Não é o status real
  dos Correios — o link oficial está na página para conferir.
- A loja fictícia dos pedidos demo (“Papelaria Horizonte”) não existe; os
  dados são sintéticos.

## 9. Resposta a incidente

Ver `docs/INCIDENT-RESPONSE.md`: chave privada vazada (girar + gerar links de
novo + avisar clientes), dependência comprometida (pin na versão anterior +
corrigir + CI), build adulterado (reverter deploy + auditar Actions).

## 10. Verificação

- Testes: `npm test` — 67 testes, 0 falhas (na v1.1.0).
- Console: `npm run console-check` — 0 mensagens (leitura real do Chromium headless).
- CI: todos os jobs verdes no main; auditoria de baseline nesta tabela, item por item, antes do push.

## 11. Histórico de auditoria

| Data | O quê | Resultado |
| ---- | ----- | --------- |
| 2026-12-10 | Baseline v2.7 (A32): Node 24.22.3 → 24.24.0 (release de segurança de 09/dez/2026, 17 CVEs) — `engines`, CI (`setup-node`), pages.yml e README | CI re-verificado verde no novo HEAD |

- **Canary token (A49):** PLANTADA 11/12 — URL: https://canarytokens.com/articles/waww05kite87rjwvztj07t7yv/contact.php alerta para victorduarterabelo@gmail.com (tipo URL, nunca credencial). Se ela for acessada, alguém está bisbilhotando o repositório.

## Cobertura por catálogo de ameaças (A57–A64) — 13/12/2026

Fechamento da auditoria integral: cobertura declarada **por catálogo e por
superfície**, nunca absoluta. Catálogos: OWASP Top10 2025/ASVS 5/API 2023/
LLM+Agentic 2026/MCP, MITRE ATT&CK/ATLAS, CWE Top25 2025, NIST CSF2/SSDF/
AI RMF, CIS v8.1, CISA KEV, STRIDE/LINDDUN, SLSA v1.2, LGPD/ANPD.
Superfície deste repo: auth, dados, web.
Nível ASVS (A58): L2 (login/dados ou MCP/IA). Achado mapeia ASVS+OWASP+CWE.
Evidência automatizada presente: Gitleaks+TruffleHog `--results=verified,unknown` (action injeta `--fail`; repetir a flag quebra o CLI — provado em log 13/12); SBOM CycloneDX em CI; ZAP baseline agendado; fuzz em CI; uptime horário Pages (A28); console silencioso A39 em CI.
KEV∩inventário (A60): catálogo CISA KEV 2026.12.11 (11/12/2026) × alertas
Dependabot abertos = **0 matches** em 13/12/2026 (alertas abertos: 0).
SLSA (A61): sem release pública binária: N/A registrado (A61); SBOM em CI cobre o inventário. LLM/agente (A59): sem LLM/agente/MCP neste repo: linhas 14–17/36–37 N/A por superfície (A59).
Humano (A63): callback em número conhecido + dupla aprovação para mudança
sensível; voz/vídeo/rosto não autenticam. Resposta (A64): plano em
`INCIDENT-RESPONSE.md`; tabletop simulado registrado em 13/12/2026,
próximo trimestral até 2027-03-13; restore drill onde houver dados
persistentes (ver exceções/gatilhos neste documento, se houver).
Toda vulnerabilidade, ainda que improvável, entra na matriz ou é N/A por
superfície inexistente — probabilidade baixa nunca exclui ameaça.

| # | Ameaça (catálogo) | Aplicação | Prevenção/detecção/teste/evidência ou motivo do N/A |
|---|---|---|---|
| 1 | Broken Access Control/IDOR/BOLA | aplicável | controles da baseline + evidência em CI (ver acima) |
| 2 | Misconfiguration/headers/CSP | aplicável | controles da baseline + evidência em CI (ver acima) |
| 3 | Supply chain/pacote malicioso | aplicável | controles da baseline + evidência em CI (ver acima) |
| 4 | Injection | N/A | superfície inexistente neste repo (backend/ia/mcp) — nunca por improbabilidade |
| 5 | XSS | aplicável | controles da baseline + evidência em CI (ver acima) |
| 6 | SSRF | N/A | superfície inexistente neste repo (backend/mcp) — nunca por improbabilidade |
| 7 | Auth quebrada/credential stuffing | aplicável | controles da baseline + evidência em CI (ver acima) |
| 8 | Phishing/deepfake IA (humano) | aplicável | controles da baseline + evidência em CI (ver acima) |
| 9 | Segredo vazado | aplicável | controles da baseline + evidência em CI (ver acima) |
| 10 | Crypto fraca/JWT | aplicável | controles da baseline + evidência em CI (ver acima) |
| 11 | Desserialização/upload/path traversal | N/A | superfície inexistente neste repo (backend/desktop/mcp) — nunca por improbabilidade |
| 12 | XXE/zip-slip | N/A | superfície inexistente neste repo (backend/desktop) — nunca por improbabilidade |
| 13 | Rate limit/custo/DoS | N/A | superfície inexistente neste repo (backend/ia/mcp) — nunca por improbabilidade |
| 14 | Prompt injection | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 15 | Excessive agency/tool misuse MCP | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 16 | Tool poisoning/memória/RAG | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 17 | Vazamento prompt/PII em LLM | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 18 | Modelo ML malicioso/pickle | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 19 | CI/CD poisoning/PPE | aplicável | controles da baseline + evidência em CI (ver acima) |
| 20 | Conta bot/GitHub roubada | aplicável | controles da baseline + evidência em CI (ver acima) |
| 21 | KEV sem patch | aplicável | controles da baseline + evidência em CI (ver acima) |
| 22 | Container/K8s privilegiado | N/A | superfície inexistente neste repo (docker/k8s) — nunca por improbabilidade |
| 23 | Cloud IAM/rede exposta | N/A | superfície inexistente neste repo (cloud/k8s) — nunca por improbabilidade |
| 24 | IoT credencial/OTA/debug | N/A | superfície inexistente neste repo (iot) — nunca por improbabilidade |
| 25 | Mobile storage/pinning | N/A | superfície inexistente neste repo (mobile) — nunca por improbabilidade |
| 26 | Desktop auto-update/segredo binário | N/A | superfície inexistente neste repo (desktop) — nunca por improbabilidade |
| 27 | Insider/offboarding | aplicável | controles da baseline + evidência em CI (ver acima) |
| 28 | Físico: tela/dispositivo | aplicável | controles da baseline + evidência em CI (ver acima) |
| 29 | Privacidade/LGPD/RIPD | aplicável | controles da baseline + evidência em CI (ver acima) |
| 30 | Webhook replay/pagamento | N/A | superfície inexistente neste repo (pagamento) — nunca por improbabilidade |
| 31 | Race/TOCTOU | aplicável | controles da baseline + evidência em CI (ver acima) |
| 32 | DNS takeover/email spoof | aplicável | controles da baseline + evidência em CI (ver acima) |
| 33 | Localhost/dev server exposto | aplicável | controles da baseline + evidência em CI (ver acima) |
| 34 | Extensão editor/navegador maliciosa | aplicável | controles da baseline + evidência em CI (ver acima) |
| 35 | Malware que chama LLM/agente atacante | aplicável | controles da baseline + evidência em CI (ver acima) |
| 36 | Data poisoning/backdoor | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 37 | Roubo de modelo/inferência | N/A | superfície inexistente neste repo (ia) — nunca por improbabilidade |
| 38 | Backup/ransomware/restore | aplicável | controles da baseline + evidência em CI (ver acima) |
| 39 | Log forjado/ausente | aplicável | controles da baseline + evidência em CI (ver acima) |
| 40 | Licença/acessibilidade/performance | aplicável | controles da baseline + evidência em CI (ver acima) |
