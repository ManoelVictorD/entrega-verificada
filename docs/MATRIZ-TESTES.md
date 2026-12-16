# Matriz de camadas de testes — entrega-verificada (baseline A65, regra 36)

Auditoria quíntupla 14/12/2026. Todas as camadas da matriz canônica
(`matriz-camadas-testes.md`) consideradas: evidência automatizada, ou N/A
justificado por superfície inexistente (nunca por improbabilidade), ou GAP
nomeado com dono e prazo. Camada com GAP não é conformidade declarada.

| Camada | Estado | Evidência / motivo do N/A / GAP |
|---|---|---|
| Unidade | evidência | suíte em src/components/__tests__/app.test.tsx (+5 arquivos) rodando no CI |
| Componente | evidência | testes de componente/módulo na suíte do CI |
| Integração | evidência | testes de integração/fluxo na suíte do CI |
| Contrato/API | evidência | schema/validação de entrada testados na suíte |
| Sistema | evidência | fluxo completo exercitado pela suíte + demo publicada |
| E2E/UI | evidência | navegador real no CI (console silencioso A39/E2E) |
| Acessibilidade | GAP | GAP nomeado (auditoria quíntupla 15/12/2026: evidência declarada sem artefato/teste localizável) — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Visual/regressão | evidência | snapshot/screenshot na suíte |
| Performance | GAP | GAP nomeado (auditoria quíntupla 15/12/2026: evidência declarada sem artefato/teste localizável) — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Carga | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Estresse | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Soak | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Spike | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Segurança SAST | evidência | CodeQL/Semgrep bloqueante no CI (A3/A19) |
| Segurança DAST | evidência | OWASP ZAP baseline no CI (A43) |
| Segurança IAST | N/A | sem runtime instrumentável em produção (sem servidor hospedado próprio) |
| SCA | evidência | SCA + Dependabot + SBOM no CI (A2/A25) |
| Secret scan | evidência | Gitleaks + TruffleHog bloqueantes (A1/A42/A51) |
| Fuzz | evidência | fuzz de parsers/entradas no CI (A46) |
| Pentest | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Mutação | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Property-based | evidência | property-based na suíte |
| Snapshot | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Compatibilidade | GAP | GAP nomeado (auditoria quíntupla 15/12/2026: evidência declarada sem artefato/teste localizável) — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Dispositivo | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Responsivo | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Offline/PWA | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Migração/dados | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Backup/restore | evidência | backup/restore documentado e testado |
| Caos/resiliência | evidência | timeout/retry/fail-closed testados (A10/A22) |
| Observabilidade | evidência | uptime/health/log sem PII (A11/A28) |
| Aceitação/UAT | evidência | critérios e demo no README; revisão do Manoel pós-publicação |
| Regressão | evidência | suíte completa a cada push/PR no CI |
| Smoke/sanidade | evidência | uptime/smoke pós-deploy (A28) |
| Exploratório | evidência | sessão exploratória da auditoria quíntupla 14/12/2026 (frentes 1–5, cético A54) |
| i18n | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Usabilidade | evidência | interface demo testável (regra 20) |
| Conformidade LGPD | evidência | THREAT-MODEL + minimização (B7/catálogo linha 29) |
| Firmware/HIL | N/A | sem firmware/hardware |

GAPs abertos nesta data: Carga, Estresse, Soak, Spike, Pentest, Mutação, Snapshot, Dispositivo, Responsivo, Offline/PWA, Migração/dados, i18n.

Correção A65 (auditoria quíntupla 15/12/2026): rebaixadas de evidência/N/A para GAP nomeado (dono Pôti, prazo 2026-12-21) por falta de artefato localizável: Acessibilidade, Performance, Compatibilidade. GAP não é conformidade.


## Elevação onda 10 — piso v2.28 (16/12/2026, só não-visuais)

Nenhum arquivo de interface/design foi alterado nesta onda: só
ferramenta/teste/configuração não-visual (frente de design separada,
um dono por repo, HEAD remoto relido antes do push). Ferramentas reais
que reprovam no CI ou em workflow agendado (menção não conta, F70);
ratchet no valor medido (A81).

| Lacuna da fila | Ferramenta real + comando | Medido → trava |
|---|---|---|
| Coverage sem threshold (A82) | `test:coverage` no CI (vitest v8 / coverage.py) | 89.64/83.47/96.29/93.07 → thresholds 89/83/96/93 (stmts/branches/funcs/linhas); meta ≥90/≥85 branches em ratchet |
| Mutação ausente (A83) | mutação dirigida semanal (`mutacao.yml`, break 100%): 3 mutantes nomeados em módulo crítico mortos pela suíte alvo | score dirigido 100% (3/3) medido na elevação; ampliar a lista é a próxima subida |
| Axe/a11y ausente (A84) | axe-core 4.14.1 via `scripts/elevacao-ui.mjs` no job `elevacao-ui` do CI | graves (critical/serious) medidos: 2 (color-contrast 6 nós + label-content-name-mismatch 1 nó); teto ratchet 2 — violação nova reprova; correção visual é da frente de design |
| Regressão visual ausente (A85) | screenshot 1280×800 vs baseline versionada `tests/visual-regression/baseline.png`, diff máx. 2% | baseline gerada na elevação e diff 0,000% na remedida; regenerada em 16/12/2026 sobre o CSS da frente de design onda 3 (diff medido contra a baseline anterior: 7,014%; axe e budget remedidos dentro do teto, nenhuma mudança de interface nesta correção); update só com revisão visual registrada |
| Performance/budget ausente (A86) | budget de bytes transferidos + load ≤20 s no mesmo job | medido 395449 bytes → budget 495000 bytes (+25% margem registrada); estouro reprova |
| innerHTML (A88) | guard test varre `src`/dashboard: zero atribuição de HTML dinâmico/`document.write`/equivalente React | confirmado zero ocorrência dinâmica na elevação; ocorrência nova reprova |
| Monolito de UI (A89) | mesmo guard: nenhum arquivo de UI >800 linhas | confirmado na elevação; estouro reprova |
| Snapshot local (A90) | snapshot local sincronizado com `.git/HEAD` conferido contra o HEAD remoto após o push | processo registrado no relatório da onda |
| Frescor de dados (A87) | N/A por superfície inexistente: sem arquivos de dados/fixtures versionados (fila sistêmica); dado é do usuário/demo declarada | premissa registrada; se dataset embarcado entrar, frescor entra junto |

Mutante vivo na primeira medição (fingerprint) virou teste novo em `signing.test.ts`; 3/3 mortos na remedida.

Restante honesto: visual é screenshot desktop 1280×800 (tablet/mobile e
estados completos do gate A94–A96 são da frente de design); performance
é budget de bytes/load, não Lighthouse CI; mutação é dirigida (3
mutantes), não Stryker/mutmut exaustivo — ampliar é a próxima subida do
ratchet. GAPs antigos da matriz seguem nomeados com dono/prazo acima.
