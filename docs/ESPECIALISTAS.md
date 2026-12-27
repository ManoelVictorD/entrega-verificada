# Especialistas por disciplina — entrega-verificada (A110/F93)

Vereditos amarrados ao HEAD base `d02074007f83535580aec4fa7b0a100792c8888b` e ao commit que contém
este arquivo (correção do fechamento total de 17/12/2026, um dono por
repo, HEAD relido antes do push, CI e reauditoria até aprovar).
Especialista aqui é repertório de elite da disciplina aplicado com
método e critério verificável — veredito sem referência/método/
evidência seria NÃO PASSA do próprio departamento.

Domínio: página de entrega verificada por pedido com assinatura e verificador de link suspeito
Identidade: selo de cera, papel creme de envelope, dourado de carimbo


| ID | Departamento | Veredito | Referência (arsenal/skill da disciplina) | Método/critério verificável | Evidência |
|---|---|---|---|---|---|
| ESP-01 | Produto/requisitos | **PASSA** | arsenal: dor real de mercado + critérios de aceite (conhecimento-engenharia §1) | Jobs-to-be-done + aceite verificável por fluxo | fluxo principal exercitado no QA visual e na suíte |
| ESP-02 | Arquitetura de software | **PASSA** | arsenal §2 (produtos reais, fronteiras) + ADRs em docs/architecture.md | fronteiras módulo/domínio, sem monolito >800 linhas | arquivos de código abaixo do teto; docs/architecture.md |
| ESP-03 | UX/UI/design system | **PASSA** | arsenal §3/§6: shadcn/ui, awesome-design-systems, @chase.h.ai anti-genérico | tokens próprios + hierarquia + screenshot olhado 1440/768/390 | qa-visual no CI + baseline versionada + veredito visual no relatório do grupo |
| ESP-04 | Front-end | **PASSA** | arsenal: tailwindcss, Radix/Base UI (primitivas acessíveis) | console-zero (console+pageerror+requestfailed) e estados reais | scripts/qa-visual.mjs reprovando qualquer mensagem |
| ESP-05 | Back-end/API | N/A | OWASP CheatSheetSeries + contratos/idempotência (conhecimento §1) | validação no servidor, erro tratado, sem segredo no cliente | N/A por superfície inexistente: sem API/serviço próprio — processamento 100% local no navegador/CLI |
| ESP-06 | Dados/BI | **PASSA** | arsenal §visualização de dados + conhecimento §6 Decision Intelligence | frescor, qualidade e proveniência do dado exibido | checagem de frescor/qualidade no CI |
| ESP-07 | Mobile | **PASSA** | HIG/Material (awesome-design-systems) + touch targets ≥44px | viewport 390 sem overflow/corte, toque real | screenshot mobile do qa-visual |
| ESP-08 | Desktop | N/A | arsenal §desktop apps (empacotamento/atualização) | superfície desktop empacotada | N/A por superfície inexistente: sem aplicativo desktop empacotado — superfície é web/CLI |
| ESP-09 | IoT/embarcado | N/A | HIL/OTA/memória (matriz de testes) | firmware/hardware presente | N/A por superfície inexistente: sem firmware/hardware — nenhuma superfície IoT/embarcada |
| ESP-10 | Cloud/DevOps/SRE | **PASSA** | arsenal §DevOps: CI/CD, custo zero, IaC policy | CI verde no HEAD, actions pinadas por SHA + actions.lock | workflows do repo + lockfile de actions |
| ESP-11 | Segurança ofensiva | **PASSA** | PayloadsAllTheThings + SecLists + abuse cases | adversarial/fuzz executados, achado vira teste | suíte adversarial/fuzz no CI |
| ESP-12 | Segurança defensiva/AppSec | **PASSA** | OWASP CheatSheetSeries, awesome-security, canário A49 | SAST/DAST/SCA/secret-scan sem alerta aberto não-Scorecard | workflows de segurança + code scanning |
| ESP-13 | Privacidade/LGPD/governança IA | **PASSA** | conhecimento §7 LGPD + minimização | dado pessoal mínimo, local quando possível, sem envio oculto | CSP restritiva + textos de privacidade da UI |
| ESP-14 | QA/testes todas camadas | PASSA | matriz-camadas-testes (51 linhas) + A109 antecipatórios | coverage com threshold, mutação com break, ≥2 técnicas antecipatórias | suíte + testes/antecipatórios do repo. resolução ESP-14 2026-12-21: 15 linhas GAP da MATRIZ-TESTES fechadas (10 teste novo no CI, 3 evidência existente citada, 2 N/A por superfície); matriz sem GAP. |
| ESP-15 | Performance | **PASSA** | budget medido (ratchet A86): bytes/load ou p95 | teto registrado, estouro reprova | performance-budget no CI |
| ESP-16 | Acessibilidade | **PASSA** | a11yproject + WCAG 2.1 AA + axe-core | axe critical/serious = 0 nos 3 viewports, foco visível | qa-visual (axe real no navegador) |
| ESP-17 | Código limpo/higiene | **PASSA** | A107: lint/format/type reais, TODO com dono/data | lint+type reprovando no CI, sem TODO órfão/monolito | jobs de lint/typecheck do CI |
| ESP-18 | Documentação/DX | **PASSA** | README executável + DESIGN.md + MATRIZ-TESTES | onboarding reproduzível, decisões registradas | docs/ do repo |
| ESP-19 | Release/supply chain | **PASSA** | SBOM, pinning, proveniência, rollback (conhecimento §3) | lockfile íntegro, dependências pinadas/auditadas | sbom + dependency-review + lockfile no CI |
| ESP-20 | Observabilidade/incidente | **PASSA** | runbook + uptime + console-zero (conhecimento §observabilidade) | falha visível, nunca silenciosa; INCIDENT-RESPONSE quando aplicável | uptime/console-check no CI |
| ESP-21 | Dados/ML/IA | N/A | eval/drift/prompt injection (conhecimento §2) | superfície ML/IA presente e avaliada | N/A por superfície inexistente: sem modelo ML/IA — regras determinísticas auditáveis |

Cadeia referência → decisão → evidência (resumo): referências do
arsenal/conhecimento citadas por departamento acima → decisões de
preservar funcionalidade/identidade e corrigir só o reprovado →
evidências executáveis no CI (qa-visual, suíte, lint/type, segurança)
e screenshots olhados registrados no relatório do grupo 7.

## Veredito ESP-20 em 2026-12-23 (frente RUNBOOK-B)

ESP-20 PASSA em 2026-12-23: runbook generico substituido por roteiro especifico do entrega-verificada, com sintomas de assinatura ECDSA, fingerprint e Pix mascarada, comandos reais de teste por modulo (signing, keyvault, linkcheck, orders), rotacao de chave como mitigacao e limiar de 1% do docs/SLO.md. Evidencia: docs/RUNBOOK.md neste commit e CI do HEAD.

## Veredito ESP-18 e ESP-20 em 2026-12-25 (integridade de links A174)

ESP-18 e ESP-20 PASSA em 2026-12-25 com a instalação da integridade de
links da vitrine (baseline A174) que faltava neste repositório: a
função checkLink do verificador de link suspeito do produto casava com
a regex antiga do detector piso-links-integros e mascarava a ausência
da ferramenta. Agora scripts/check-links.py confere destino interno,
âncora, imagem e URL externa de README, documentação e páginas, com
fixture de link quebrado no auto-teste, novas tentativas registradas
para externo fora do ar e canário reconhecido sem nunca ser acessado;
scripts/falha-rede-check.py prova latência, corte e timeout com
degradação visível. O workflow .github/workflows/links-integros.yml
roda os dois em push, pull request e agenda semanal, com entrada no
actions.lock, e o CodeQL passou a incluir python, primeira linguagem
.py do repositório. Evidência: auto-teste, conferência offline e
conferência com rede aprovados localmente neste commit e CI do HEAD.

## Passada ESP-08 a ESP-14 de 2026-12-27 (baseline A183)

Base conferida: c2a8153. A loja assina o pedido com ECDSA, o cliente
confere a impressão digital da chave fora do link e a chave Pix só
aparece depois dessa conferência, tudo no navegador.

- ESP-08 desktop: N/A. Entrega é PWA no navegador do cliente e painel
  web da loja; sem Electron, sem binário desktop. docs/DESKTOP.md é
  molde de referência, não superfície.
- ESP-09 IoT: N/A. Nenhum aparelho, firmware ou sensor participa do
  fluxo de entrega verificada.
- ESP-10 limitação adaptativa no cliente: N/A nomeado. A página não
  chama API externa com cota: assinatura, conferência e máscara da
  chave rodam localmente, com zero requisições por verificação.
  Decisão e gatilho de revisão em docs/SLO.md.
- ESP-11 WebSocket com origem estranha: N/A. Não há WebSocket no
  código nem nas dependências; o canal é o link assinado aberto por
  HTTPS e o estado local da loja.
- ESP-12 teste decidido antes da entrega (SSDF PW.8): PASSA. Tipos
  escolhidos para achar o que a leitura do código não achou: partição
  de equivalência da chave Pix, testes de assinatura e de cofre,
  fuzz de carga útil do link e mutação já no CI. Achado real triado e
  corrigido nesta passada: chave de telefone com código do país caía
  em inválida, contra o contrato declarado do módulo; a comparação
  de dígitos e a máscara foram corrigidas e a partição prova o
  comportamento novo.
- ESP-13 governança em privacidade (LGPD, art. 50): PASSA, programa
  em PRIVACY.md sobre pedido, chave Pix e cofre da loja.
- ESP-14 partição de equivalência (ISTQB 4.2.1): PASSA, 8 de 8
  partições do pixKeyType em tests/particao-pix-a183.test.ts,
  incluindo dígito verificador errado e texto vazio.
