# Teste Adversário — Entrega Verificada (baseline A21)

> Antes de cada release, um teste adversário tenta QUEBRAR o sistema.
> Vetores tentados, resultado de cada um e correções. Os vetores
> automatizados vivem em `src/lib/__tests__/orders.test.ts`,
> `src/lib/__tests__/linkcheck.test.ts` e `src/lib/__tests__/validators.test.ts`
> (rodam em `npm test`); os manuais estão nesta lista.

Data da execução: 2026-12-10 (v1.0.0, antes do primeiro push; §4 e §6 atualizados na v1.1.0, 2026-12-10, após o alerta CodeQL).

## 1. Forjar a identidade da loja (o vetor central)

| # | Vetor | Resultado |
| - | ----- | --------- |
| 1.1 | Trocar o valor do pedido para R$ 67,69 (a taxa do golpe) mantendo a assinatura original | **Bloqueado** — selo inválido, página mostra o alerta e esconde a chave Pix |
| 1.2 | Atacante gera par de chaves próprio e assina pedido com nome/CNPJ/Pix da loja vítima (auditoria 14/12) | **Não confirma a loja** — veredito “assinatura consistente, loja não confirmada”, Pix escondida; só o fingerprint conferido contra o canal oficial confirma (`orders.test.ts`) |
| 1.3 | Adulterar status/createdAt do pedido assinado | **Bloqueado** — status e data entram na mensagem v3 (JSON canônico); avançar status re-assina com a chave desbloqueada |
| 1.4 | Colisão de canonicalização (cliente “a|b”+produto “c” × cliente “a”+produto “b|c”) | **Bloqueado na v3** — JSON de array separa os campos; a colisão do formato legado é demonstrada em teste e o legado é marcado na tela |
| 1.5 | Abrir o link em outro aparelho (sem o localStorage da loja) | **Funciona** — payload assinado completo no parâmetro `d`, validado por schema estrito com teto |
| 1.2 | Trocar a chave Pix pela do golpista mantendo a assinatura | **Bloqueado** — idem |
| 1.3 | Trocar o rastreio, o CNPJ, o produto, o cliente ou o id | **Bloqueado** — cada campo é coberto pela mensagem canônica |
| 1.4 | Assinar com outra chave | **Bloqueado** — a verificação usa a chave da loja |
| 1.5 | Assinatura vazia, curta (3 chars) ou com caractere fora de hex | **Bloqueado** — fail-closed, nunca “verdadeiro por falta de dado” |
| 1.6 | Assinatura com maiúsculas (mesmos dígitos, outra caixa) | **Bloqueado** — o formato exigido é `^[0-9a-f]{32}$` |
| 1.7 | Reutilizar a assinatura de outro pedido no mesmo link | **Bloqueado** — a mensagem canônica inclui o id do pedido |
| 1.8 | Dois pedidos com a mesma chave | **OK** — assinaturas diferentes (a mensagem inclui id + valor + rastreio) |

## 2. Enganar o verificador de link

| # | Vetor | Resultado |
| - | ----- | --------- |
| 2.1 | `https://correios-rastreio.site/pagar?taxa=67,69` (golpe real) | **Golpe** (placar 100) |
| 2.2 | `https://www.correlos.com.br/rastreio` (letra trocada) | **Golpe** (placar 60) |
| 2.3 | `https://correios.com.br.rastreio-pago.site/entrega` (oficial como subdomínio) | **Golpe** — o domínio real é o final |
| 2.4 | `https://correios.com.br@malicioso.site/rastreio` (“@” escondendo o destino) | **Golpe** |
| 2.5 | `https://45.90.12.34/rastreio` (IP no lugar de nome) | **Golpe** |
| 2.6 | `https://bit.ly/3abcXYZ` (encurtador) | **Suspeito** — destino escondido |
| 2.7 | `https://xn--correios-9za.com.br/rastreio` (punycode) | **Golpe/Suspeito** |
| 2.8 | `http://rastreamento.correios.com.br/app/` (oficial sem cadeado) | **Não é golpe** — o http soma pontos, mas o domínio oficial compensa; o veredito não é “golpe” |
| 2.9 | `https://rastreamento.correios.com.br/...` (oficial) | **Seguro** (placar 0) |
| 2.10 | Entrada vazia / texto que não é URL / texto de 3000+ caracteres | **Suspeito**, sem crash — nunca “seguro” por falta de dado |

## 3. Quebrar os formulários

| # | Vetor | Resultado |
| - | ----- | --------- |
| 3.1 | CNPJ com dígito verificador errado (`...-96`) | **Rejeitado** com mensagem em pt-BR |
| 3.2 | CNPJ `11.111.111/1111-11` (sequência) | **Rejeitado** |
| 3.3 | Chave Pix `529.982.247-26` (CPF com dígito errado) | **Rejeitada** — e não aceita como telefone (o telefone celular tem que começar com 9) |
| 3.4 | Chave Pix `não é chave` / `123` / vazia | **Rejeitada** |
| 3.5 | Rastreio `AA12345678BR` (8 dígitos) / `A1123456789BR` | **Rejeitado** |
| 3.6 | Valor `0`, `-100`, `89,900` (3 casas) | **Rejeitado** pelo schema |
| 3.7 | Texto com `<script>alert(1)</script>` no nome do produto | **Neutralizado** — React escapa; sem `innerHTML`/`eval` em `src/` |
| 3.8 | Pedido corrompido no localStorage (JSON inválido ou schema antigo) | **Ignorado** — o painel abre sem crash (A10) |
| 3.9 | Pular etapa da máquina de estados (criado → em trânsito) | **Bloqueado** — só 1 passo por vez, só para frente |

## 4. Criptografia

| # | Vetor | Resultado |
| - | ----- | --------- |
| 4.1 | Assinatura ECDSA: assinar no Node verifica no app e vice-versa (oráculo `node:crypto`) | **Iguais** — interoperáveis |
| 4.2 | Assinatura de outra chave, mensagem alterada (1 caractere), assinatura malformada | **Falsas** — fail-closed |
| 4.3 | Chave privada em texto claro no localStorage (alerta CodeQL `clear-text-storage-of-sensitive-data`, v1.0.0) | **Corrigido na v1.1** — a privada vive SÓ como texto cifrado (AES-GCM); o teste `keyvault.test.ts` prova que o registro não contém PKCS#8 nem o parâmetro privado "d" |
| 4.4 | Senha errada do cofre | **Não desbloqueia** — a privada continua só na memória cifrada |
| 4.5 | Último caractere da assinatura em base64url trocado ('A' → 'B') | **Ainda válida** — o último caractere carrega só bits de preenchimento; o teste adversário adultera o caractere do meio (posição 20) — lição registrada para não gerar falso-positivo |

## 5. Navegador e console

| # | Vetor | Resultado |
| - | ----- | --------- |
| 5.1 | Abrir o app e navegar pelas 4 abas + verificar assinatura consistente + adulterada + verificador + criar cofre + criar pedido e verificar | **0 mensagens** no console (leitura real, `scripts/console-check.mjs`) |
| 5.2 | `frame-ancestors` na meta CSP | **Ausente** — a diretiva só vale por header; a proteção é o frame-buster |
| 5.3 | `style` inline (a CSP `style-src 'self'` bloquearia e geraria violação no console) | **Corrigido** — selo por classes Tailwind, barra de risco em SVG (atributo `width`) |

## 6. Correções aplicadas nesta passada (regra 23)

1. Typosquatting valia 55 pontos — `correlos.com.br` ficava “suspeito” (abaixo
   de 60) em vez de “golpe”. **Corrigido:** imitação do nome dos Correios vale
   60 pontos.
2. CPF com dígito errado era aceito como telefone (11 dígitos ambíguos).
   **Corrigido:** telefone celular tem que começar com 9; fixo, com 2–5.
3. Vetores RFC 4231 com bytes crus (0xaa/0xdd) não cabem numa string JS (o
   TextEncoder os re-codifica em UTF-8). **Corrigido:** o ramo de chave longa
   é coberto pelo oráculo `node:crypto` com chave ASCII longa.
4. `style` inline no selo e na barra de risco violaria a CSP e sujaria o
   console. **Corrigido** antes do primeiro build (ver §5.3).
5. Alerta CodeQL `clear-text-storage-of-sensitive-data` (v1.0.0): a chave
   HMAC vivia em texto claro no localStorage. **Corrigido na v1.1:** HMAC
   → ECDSA P-256 + cofre com senha (PBKDF2 100k + AES-GCM); a privada nunca
   fica em texto claro e a verificação usa só a chave pública do link.
6. Adulterar o último caractere da assinatura em base64url não quebra o
   selo — o caractere final carrega só bits de preenchimento. **Corrigido:**
   o teste adversário e o console-check adulteram o caractere do meio
   (posição 20), que muda o byte decodificado de verdade.

## 7. Vetores burlados sem correção

Nenhum. Todos os vetores tentados estão bloqueados ou cobertos acima.
