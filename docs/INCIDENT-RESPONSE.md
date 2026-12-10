# Resposta a Incidente — Entrega Verificada

> Plano curto (baseline A26): o que fazer quando uma vulnerabilidade
> ou incidente for encontrado neste projeto.
>
> Quem age: o Manoel (dono do repositório). Prazo: item bloqueante em até
> 24 h. Comunicação: issue no repositório + aviso no README se houver
> usuário afetado. Registro: post-mortem curto nesta pasta.

## 1. Chave privada da loja vazada (o incidente mais grave deste projeto)

**Sinal:** a chave privada (ou a senha do cofre) aparece em log, mensagem, issue, backup ou em outro aparelho. O texto cifrado do cofre sozinho NÃO é vazamento — sem a senha, a chave não sai dele.

**Conter (agora):**
1. No painel, girar a chave de assinatura (com confirmação) — a chave antiga morre na hora.
2. Gerar os links de todos os pedidos ativos de novo e reenviar no WhatsApp.
3. Avisar os clientes com pedido a caminho: “o link antigo não vale mais; use o novo”.

**Erradicar:** apagar a cópia vazada onde ela estiver (mensagem, arquivo, backup). Se a chave foi commitada, tratar como segredo comprometido (revogar/girar primeiro, limpar o histórico depois — nunca o contrário). Trocar a senha do cofre também.

**Recuperar:** conferir que todos os links novos validam o selo e que nenhum link antigo valida mais.

**Comunicar:** avisar os clientes afetados por WhatsApp; se houver pagamento feito para chave errada, orientar o registro no banco e o boletim de ocorrência.

## 2. Dependência comprometida (MAL-* ou CVE HIGH/CRITICAL)

**Sinal:** Dependabot alert, CI vermelho no `npm audit`/Trivy, ou aviso de verme (ex.: ChainDrop/Shai-Hulud).

**Conter:** pinar a dependência na última versão anterior ao incidente (nunca atualizar durante a janela do incidente sem conferir tag + changelog + checksum).

**Erradicar:** atualizar para a versão corrigida, rodar `npm test` + `npm run build` + `console-check`, e publicar.

**Recuperar:** CI verde no main + 0 alerts HIGH/CRITICAL abertos.

## 3. Build ou deploy adulterado (Pages servindo conteúdo errado)

**Sinal:** o site no ar não bate com o `main`, ou o console-check falha no site publicado.

**Conter:** reverter o deploy (novo push do `main` conhecido-bom) e desabilitar o workflow de Pages até a causa ser encontrada.

**Erradicar:** auditar as Actions (SHA pins + `actions.lock`), o histórico de commits e os secrets; rodar o zizmor.

**Recuperar:** deploy novo + console-check no site publicado (0 mensagens) + verificação visual.

## 4. Selo validando dado adulterado (falha criptográfica)

**Sinal:** um link com dado alterado mostra o selo válido.

**Conter:** tratar como P0 — o projeto perde o sentido se o selo não for confiável. Suspender a divulgação do link até a correção.

**Erradicar:** revisar `signedMessage` (todos os campos cobertos?), `verifyOrderSignature` (fail-closed?) e o `signing.ts`/`keyvault.ts` (oráculo `node:crypto` passa?).

**Recuperar:** testes adversários (§1 do TESTE-ADVERSARIO.md) todos verdes + nova auditoria antes de republicar.

## 5. Golpe novo usando o nome do projeto

**Sinal:** mensagem circulando com link que imita o Entrega Verificada.

**Conter:** registrar o domínio/padrão novo no verificador de link (novo sinal ou novo exemplo) e publicar a atualização.

**Erradicar:** avisar os clientes da loja afetada; denunciar o domínio.

**Comunicar:** atualizar a seção “Como funciona” com o padrão novo, com data.

## Registro (post-mortem)

Cada incidente gera uma entrada aqui: data, o que aconteceu, o que foi feito, o que mudou (baseline, checklist ou CI) para não repetir.
