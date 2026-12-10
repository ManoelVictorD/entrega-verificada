# Política de segurança

## Reportar uma vulnerabilidade

**Não abra uma issue pública** para reportar uma vulnerabilidade de segurança.

Reporte de forma privada em [GitHub Security Advisories](https://github.com/ManoelVictorD/entrega-verificada/security/advisories/new)
("Report a vulnerability"). Descreva o problema, os passos para reproduzir e,
se possível, o impacto.

## O que acontece depois

1. Confirmamos o recebimento em até 5 dias úteis.
2. Investigamos, corrigimos e publicamos a correção com crédito a quem reportou
   (se desejar).
3. Divulgamos a correção no CHANGELOG e, quando aplicável, em um advisory do
   GitHub.

## Escopo

Este projeto é um PWA 100% local: não há servidor, conta, nem dado pessoal
trafegando. O escopo de segurança cobre o código do app, suas dependências e
o pipeline de CI (incluindo o deploy no GitHub Pages). O modelo de ameaça
completo está em [`THREAT-MODEL.md`](THREAT-MODEL.md).

## Boas práticas para quem usa o app

- Os dados ficam no navegador do aparelho (localStorage): dados da loja,
  cofre da chave (só o texto cifrado) e pedidos. Limpar os dados do navegador
  apaga tudo — antes de trocar de aparelho, gere os links de novo no aparelho novo.
- **A chave privada é o segredo que assina os selos.** Nesta demo ela vive no
  cofre do navegador da loja, cifrada com a senha (PBKDF2 + AES-GCM). Não
  copie a senha para lugar nenhum, não a cole em mensagem nem em issue. Se
  ela vazar, gire a chave no painel (todos os links antigos deixam de
  validar) e gere os links de novo. O texto cifrado do cofre sozinho não é
  vazamento — sem a senha, a chave não sai dele.
- Nunca pague uma “taxa de entrega” que chegou por mensagem: os Correios não
  cobram taxa de entrega por Pix em link de mensagem. Confira o selo na
  página de entrega verificada antes de pagar qualquer coisa.
- A chave Pix exibida ao cliente é mascarada de propósito — não tente
  “completá-la” a partir de outra fonte: confirme com a loja por outro canal.
