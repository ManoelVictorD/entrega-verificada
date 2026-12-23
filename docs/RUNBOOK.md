# Runbook de operacao: entrega-verificada

Superficie operada: PWA local React e Vite no GitHub Pages
(https://manoelvictord.github.io/entrega-verificada/). A loja assina o
pedido com ECDSA em src/lib/signing.ts, guarda a chave no cofre de
src/lib/keyvault.ts e o cliente confere o fingerprint antes de ver a
chave Pix mascarada. Dados ficam no aparelho, em localStorage.

## Sintomas

- Link de pedido legitimo abrindo com alerta de assinatura invalida.
- Fingerprint da tela diferente do publicado no canal oficial da loja.
- Chave Pix visivel antes da confirmacao da loja. Trate como critico.
- Verificador de link suspeito marcando loja legitima como golpe, ou
  deixando passar imitacao de Correios.
- Painel da loja sem pedidos apos atualizacao do PWA.

## Diagnostico com comandos do repo

```bash
npm ci
npx vitest run src/lib/__tests__/signing.test.ts src/lib/__tests__/keyvault.test.ts
npx vitest run src/lib/__tests__/linkcheck.test.ts src/lib/__tests__/orders.test.ts
npm test
npm run build
npm run console-check
curl -I https://manoelvictord.github.io/entrega-verificada/
```

- Assinatura invalida: gere um pedido novo no painel com a loja demo
  e abra o link em janela anonima. Se o pedido novo valida e o antigo
  nao, o link antigo foi alterado ou a chave girou. Confira
  src/lib/orders.ts e src/lib/tracking.ts antes de mexer na assinatura.
- Pix exposta cedo: reproduza sem confirmar o fingerprint e pare a
  publicacao. A regra vive nas paginas src/pages/Verificar.tsx e
  src/lib/pix.ts e precisa de teste de regressao.
- Verificador errado: monte o caso em src/lib/linkcheck.ts com o
  motivo esperado. O fuzz de Pix fica em fuzz/fuzz-pix.ts.

## Mitigacao

- Chave comprometida ou senha do cofre vazada: rotacione a chave no
  VaultPanel, publique o fingerprint novo no canal oficial da loja e
  gere links novos. Link assinado com a chave antiga nao volta a ser
  confiavel por rollback de codigo.
- Nunca peca a senha do cofre, a chave privada ou a chave Pix completa
  em issue, log ou print. Diagnostico se faz com pedido demo.
- Pedidos sumidos: nao limpe o localStorage do aparelho da loja. A
  recuperacao de codigo nao toca o dado local, e apagar o navegador
  apaga painel, pedidos e cofre juntos.
- Falso positivo do verificador: ajuste a regra nomeada em
  src/lib/linkcheck.ts com teste, sem afrouxar os sinais de golpe
  conhecidos, como a taxa falsa de liberacao de encomenda.

## Rollback

Siga docs/ROLLBACK.md: redeploy no Pages do commit da ultima tag boa.
Rollback nao desfaz rotacao de chave nem revalida link antigo. Depois
de voltar, crie um pedido demo, abra o link e confirme que a Pix so
aparece apos o fingerprint conferido.

## Subida e verificacao de saude

Push na main dispara ci.yml e pages.yml. Saude exige CI verde no
HEAD, HTTP 200 na demonstracao, console limpo via npm run
console-check e o fluxo demo completo: criar pedido, abrir link,
confirmar fingerprint e so entao ver a Pix mascarada. O workflow
uptime.yml confere a demonstracao de hora em hora.

## Limiares do SLO

No entrega-verificada, o orcamento mensal de erro do docs/SLO.md e 1%
das verificacoes de
uptime. Pix visivel sem confirmacao ou assinatura aceitando dado
alterado nao consome orcamento: e incidente de seguranca imediato,
mesmo com a demonstracao no ar.

## Escalacao e contato

Dono: ManoelVictorD. Uso comum entra por issue com o template do repo
(SUPPORT.md). Suspeita de chave vazada ou de Pix exposta segue o
relato privado do SECURITY.md, sem link real de cliente no relato.
Fechamento sem culpa do incidente: causa, impacto, correcao e trava no
CHANGELOG na mesma passada.
