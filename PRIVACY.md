# Privacidade — Entrega Verificada

- **Telemetria de terceiros: nenhuma.** Sem analytics, pixel ou fonte
  externa rastreável na demonstração.
- **Dado local fica local.** O que a interface guarda no navegador
  (localStorage/IndexedDB, quando usa) serve só ao funcionamento no
  próprio dispositivo, com expiração e caminho de apagar/exportar na
  própria interface quando há dado do usuário.
- **Minimização:** só o campo necessário à tarefa; nada de CPF, senha
  ou dado sensível em log, URL ou armazenamento em claro.
- **Base legal e finalidade:** execução da tarefa pedida pelo usuário;
  nenhum compartilhamento com terceiros além do serviço que o próprio
  usuário configurar explicitamente.
- **Direitos:** apagar os dados locais do navegador encerra o
  tratamento local; dúvidas pelo canal do SECURITY.md.

## Programa de governança em privacidade (LGPD, art. 50, 2026-12-27)

Dados do fluxo real: nome e pedido do cliente dentro do link
assinado, chave Pix da loja exibida mascarada e chave privada da loja
guardada em cofre cifrado no navegador dela. Regras de boas práticas:
a chave Pix completa nunca aparece na página pública, a chave privada
nunca sai do cofre e o link carrega só o pedido daquela compra.

Salvaguardas da avaliação de riscos: o risco maior é o link vazado
expor o pedido, tratado com carga útil mínima e validade do pedido; o
segundo é a loja perder a senha do cofre, tratado com rotação de
chave e nova impressão digital para conferir no canal oficial. A
máscara da chave foi reforçada nesta passada para telefone com código
do país, achado da partição de equivalência.

Plano de incidente: chave da loja comprometida se resolve gerando par
novo, publicando a impressão digital nova no canal oficial e
revogando links antigos pelo prazo do pedido. Efetividade
demonstrável: verificação local provada por teste, cofre com PBKDF2
de 600 mil iterações e revisão do programa a cada rotação.
