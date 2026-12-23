# Produto - Entrega Verificada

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

## Árvore de oportunidade e solução (OST)

- **Resultado:** cliente confirma que o link de entrega veio da loja de
  verdade antes de pagar qualquer taxa, e a loja honesta ganha como
  provar que é ela.
- **North Star (registrada nesta passada, sem telemetria afirmada):**
  páginas de entrega abertas em que o cliente confere o fingerprint no
  canal oficial antes de ver a chave Pix. É definição registrada a
  partir da métrica de sucesso acima; nenhum valor é afirmado sem
  medição correspondente.
- **Oportunidades (dor real):**
  1. Link clonado dos Correios cobra taxa por Pix com aparência oficial.
  2. Assinatura consistente sozinha não prova identidade da loja.
  3. Chave Pix exibida cedo demais vira o destino do golpe.
  4. Quem recebe link suspeito sem pedido não tem onde conferir.
- **Soluções comparadas:**
  | Solução | Decisão | Motivo |
  |---|---|---|
  | Pedido assinado inteiro no link, abrindo em qualquer aparelho | Adotada | Qualquer alteração quebra a assinatura sem precisar de servidor |
  | Fingerprint conferido fora do link, no canal oficial da loja | Adotada | É o passo que fecha identidade, não só integridade |
  | Selo visual de loja verificada dentro da própria página | Descartada | Golpista copia selo; prova tem que estar fora do link |
  | Cadastro de lojas com diretório público pesquisável | Adiada | Diretório vira alvo e exige moderação antes de provar o núcleo |
- **Teste de suposição:** hipótese de que esconder a chave Pix até a
  conferência do fingerprint faz o cliente completar a conferência em
  vez de pagar direto. Limiar declarado como hipótese antes de medir:
  pelo menos 7 em cada 10 participantes de teste com link simulado
  conferem o fingerprint antes de procurar onde pagar.

## Classificação de Kano

Origem: hipótese fundamentada no uso documentado neste repositório, sem
amostra de usuários. Nenhum coeficiente é afirmado; coeficiente só entra
com o par de perguntas funcional e disfuncional aplicado a amostra real.
Regra: funcionalidade Obrigatória incompleta reprova o lançamento.

| Funcionalidade | Classe | Justificativa |
|---|---|---|
| Assinatura ECDSA sobre marca, CNPJ, rastreio, status e chave Pix | Obrigatória | Sem assinatura, qualquer dado do pedido pode ser trocado |
| Chave Pix mascarada e só após a loja ser confirmada | Obrigatória | Mostrar a chave antes entrega o destino do pagamento ao golpe |
| Alerta quando a assinatura não bate | Obrigatória | Link adulterado precisa gritar, não sussurrar |
| Veredito em dois níveis, assinatura consistente e loja confirmada | Unidimensional | Quanto mais clara a diferença, menos falsa segurança |
| Validação de CNPJ, chave Pix e rastreio S10 antes de gerar o link | Unidimensional | Erro barrado na criação evita link quebrado para o cliente |
| Verificador de link suspeito com placar e motivos em linguagem simples | Atrativa | Protege também quem nem comprou na loja |
| Mensagem pronta para WhatsApp com o link verificado | Atrativa | A loja compartilha certo sem montar texto na mão |
| Cofre da chave com senha e rotação | Indiferente | Segurança de bastidor que o cliente não vê |
| Estatísticas de pedidos no painel da loja | Indiferente | Ajuda a operação, não muda a conferência do cliente |
| Selo de verificado desenhado na página como prova única | Reversa | Selo copiável cria confiança falsa, pior que nenhum selo |
