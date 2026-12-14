// ComoFunciona.tsx — o golpe, a defesa e os limites (em linguagem simples).
import { Card, SectionTitle } from '../components/ui';

export default function ComoFunciona() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-seal-900">Como funciona</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-soft">
          O golpe, a defesa e o que este app não promete — tudo em linguagem simples.
        </p>
      </div>

      <Card>
        <SectionTitle>O golpe — como ele funciona</SectionTitle>
        <p className="text-sm leading-relaxed text-ink-soft">
          Em dezembro de 2026, a ESET alertou para um golpe que clona o site dos Correios: a
          vítima recebe uma mensagem dizendo que a encomenda está retida e precisa pagar uma
          “taxa” de <strong className="text-ink">R$ 67,69 por Pix</strong> para liberar a
          entrega. O link leva a uma cópia do site dos Correios — igual na aparência — e o
          pagamento vai para a conta do golpista. O cliente não tem como saber se o link que
          recebeu veio da loja ou do golpe: os dois chegam do mesmo jeito, por WhatsApp.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          O ponto fraco do cliente é a falta de uma prova: nada no link diz “esta mensagem é
          mesmo da loja”. É essa prova que o Entrega Verificada cria.
        </p>
      </Card>

      <Card>
        <SectionTitle>A defesa — assinatura + fingerprint da loja</SectionTitle>
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink-soft">
          <li>
            <strong className="text-ink">A loja cria o pedido</strong> com marca, CNPJ,
            rastreio oficial e chave Pix — tudo validado (CNPJ com dígitos verificadores,
            chave Pix com formato válido, rastreio no padrão dos Correios).
          </li>
          <li>
            <strong className="text-ink">O app assina o pedido</strong> com a chave privada
            da loja (assinatura digital ECDSA, guardada no cofre com senha) e gera o link com
            o pedido assinado inteiro — abre em qualquer aparelho. A loja publica o
            fingerprint (impressão digital) da chave dela num canal oficial: site, perfil
            oficial ou nota.
          </li>
          <li>
            <strong className="text-ink">A loja compartilha o link no WhatsApp</strong> com
            a mensagem pronta.
          </li>
          <li>
            <strong className="text-ink">O cliente abre o link</strong>: o app verifica a
            assinatura. Se qualquer dado foi alterado (valor, chave Pix, rastreio, status), a
            assinatura não bate e a página avisa para não pagar. Assinatura que bate prova
            que os dados não foram alterados — mas ainda não prova que quem assinou é a
            loja.
          </li>
          <li>
            <strong className="text-ink">O cliente confere o fingerprint</strong> da chave do
            link com o publicado no canal oficial da loja. Só quando os dois são iguais a
            página confirma a loja e mostra a chave Pix. Sem essa conferência, o veredito é
            “assinatura consistente, loja não confirmada”.
          </li>
        </ol>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          O golpista pode gerar a chave dele e assinar um pedido falso com o nome da loja —
          a assinatura dele também “bate”. O que ele não consegue é fazer o fingerprint da
          chave dele ser igual ao fingerprint que a loja de verdade publicou no canal
          oficial dela. É essa comparação, fora do link, que separa a loja do golpe.
        </p>
      </Card>

      <Card>
        <SectionTitle>O verificador de link — quando o link não é da loja</SectionTitle>
        <p className="text-sm leading-relaxed text-ink-soft">
          Nem todo link suspeito vem com pedido. O verificador analisa o endereço sem abri-lo:
          imitação do nome dos Correios (letra trocada, hífen, sufixo), encurtador escondendo o
          destino, final de domínio usado em golpe (.site, .top, .xyz), endereço sem cadeado
          (http), número no lugar de nome, “@” escondendo o destino e as palavras de pressão
          (“taxa”, “regularize”, “bloqueado”) — incluindo o valor exato da taxa do golpe,
          R$ 67,69.
        </p>
      </Card>

      <Card>
        <SectionTitle>Limites honestos — o que este app não faz</SectionTitle>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-soft">
          <li>
            <strong className="text-ink">É uma demonstração local:</strong> a chave da loja
            vive cifrada no navegador dela e o pedido assinado viaja no link. Em produção, a
            chave tem que viver no servidor. E a confirmação da loja depende de a loja
            publicar o fingerprint num canal oficial e de o cliente conferir — sem isso, a
            página só afirma consistência, nunca autenticidade.
          </li>
          <li>
            <strong className="text-ink">O rastreio é simulado:</strong> a linha do tempo é
            gerada a partir do código do pedido. Em produção, a loja consulta a API oficial
            dos Correios.
          </li>
          <li>
            <strong className="text-ink">O verificador é heurístico:</strong> ele não abre o
            link nem consulta lista de reputação. Um domínio novo e limpo pode ser golpe —
            por isso o veredito “seguro” nunca diz “100% seguro”.
          </li>
          <li>
            <strong className="text-ink">A loja precisa guardar a chave:</strong> se a chave
            vazar, o golpista forja selos — gire a chave no painel e gere os links de novo.
          </li>
        </ul>
      </Card>

      <Card>
        <SectionTitle>Para a loja — o que muda no dia a dia</SectionTitle>
        <p className="text-sm leading-relaxed text-ink-soft">
          Nada muda no fluxo: a loja continua avisando o cliente no WhatsApp, só que agora com
          um link assinado e um fingerprint publicado para o cliente conferir que é ela. O cliente que já desconfiava de link passa a ter onde
          conferir — e a loja honesta passa a ter como provar que é real, sem pagar nada por
          isso.
        </p>
      </Card>
    </div>
  );
}
