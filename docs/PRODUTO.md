# Produto — Entrega Verificada

Página de entrega verificada por pedido: link com pedido assinado (ECDSA) que abre em qualquer aparelho, fingerprint da chave da loja conferível no canal oficial, rastreio e chave Pix só após confirmar a loja. Verificador de link suspeito incluído. Tudo local, em pt-BR.

## Persona
Quem sente a dor que este projeto resolve, no contexto de uso real
descrito no README. Sem persona inventada além do uso documentado.

## Métrica de sucesso
A tarefa principal conclui sem erro e sem vazamento: suíte verde,
console limpo, demonstração abrindo e fluxo principal executável de
ponta a ponta por um usuário novo seguindo o "Como usar".

## Critérios de aceite
- Fluxo principal funciona como documentado, com estados de erro claros.
- Nenhum dado sai do dispositivo/serviço sem necessidade declarada
  (ver PRIVACY.md quando aplicável).
- Acessível por teclado, com foco visível e movimento reduzido.
- Regressão coberta por teste automatizado no CI.
