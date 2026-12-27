# SLO e recuperação — Entrega Verificada

- **Objetivo:** demonstração/serviço disponível e íntegro; orçamento
  de erro mensal de 1% das verificações de uptime (quando há uptime).
- **Detecção:** workflow de uptime/console do CI; falha abre alerta e
  só fecha com recuperação verificada, nunca por silêncio.
- **Recuperação:** rollback pela release anterior (docs/ROLLBACK.md);
  dado local do usuário não é tocado pela recuperação.
- **Revisão:** SLO e orçamento revistos a cada rotação de especialistas.

## Decisão de limitação adaptativa no cliente (2026-12-27, A183)

Sem cliente de serviço com cota neste produto: conferir um pedido
custa zero chamadas de API, porque a assinatura ECDSA é verificada no
aparelho do cliente e a chave da loja viaja no próprio link. Não há
pedido tentado nem aceito para contar. Se um dia existir consulta
externa, por exemplo lista de lojas denunciadas, ela nasce com janela
de 60 segundos, K igual a 2 e recusa local sem rede, e esta decisão
cai na mesma passada em que a consulta entrar.
