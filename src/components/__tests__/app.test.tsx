// Testes de componente: o app monta, as abas navegam e o verificador marca o golpe.
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';
import VerificadorLink from '../../pages/VerificadorLink';
import { DEMO_ORDERS } from '../../lib/demo';

describe('App', () => {
  it('monta o painel da loja com os pedidos demo', () => {
    window.location.hash = '#/painel';
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Painel da loja' })).toBeInTheDocument();
    expect(screen.getByText(/Kit papelaria criativa/)).toBeInTheDocument();
  });

  it('link do pedido demo: assinatura consistente, loja não confirmada sem fingerprint', async () => {
    const demo = DEMO_ORDERS[0];
    window.location.hash = `#/verificar?pid=${demo.id}&sig=${demo.sig}&pub=${demo.pub}`;
    render(<App />);
    // Auditoria 14/12: sem fingerprint conferido contra canal oficial, a
    // tela NÃO afirma autenticidade da loja nem mostra a chave Pix.
    expect(
      await screen.findByText(/Assinatura consistente, loja não confirmada/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Loja confirmada pelo fingerprint/)).not.toBeInTheDocument();
    expect(screen.getByText(/só aparece depois de você confirmar a loja/)).toBeInTheDocument();
  });

  it('payload no link abre o pedido sem depender do armazenamento local', async () => {
    const { encodeOrderPayload } = await import('../../lib/orders');
    const demo = DEMO_ORDERS[0];
    localStorage.clear();
    window.location.hash = `#/verificar?d=${encodeOrderPayload(demo)}`;
    render(<App />);
    expect(
      await screen.findByText(/Assinatura consistente, loja não confirmada/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Kit papelaria criativa/)).toBeInTheDocument();
  });

  it('abre a rota de verificação com assinatura adulterada e mostra o alerta', async () => {
    const demo = DEMO_ORDERS[0];
    // Adultera um caractere do MEIO da assinatura: o último caractere carrega
    // só bits de preenchimento do base64 (trocar 'A' por 'B' ali não muda o
    // byte decodificado — a assinatura continuaria válida).
    const tamperedSig = `${demo.sig.slice(0, 20)}${demo.sig[20] === 'A' ? 'B' : 'A'}${demo.sig.slice(21)}`;
    window.location.hash = `#/verificar?pid=${demo.id}&sig=${tamperedSig}&pub=${demo.pub}`;
    render(<App />);
    expect(await screen.findByText(/não passou na verificação/)).toBeInTheDocument();
  });

  it('assinatura adulterada dentro do payload d mostra o alerta', async () => {
    const { encodeOrderPayload } = await import('../../lib/orders');
    const demo = DEMO_ORDERS[0];
    const tamperedSig = `${demo.sig.slice(0, 20)}${demo.sig[20] === 'A' ? 'B' : 'A'}${demo.sig.slice(21)}`;
    window.location.hash = `#/verificar?d=${encodeOrderPayload({ ...demo, sig: tamperedSig })}`;
    render(<App />);
    expect(await screen.findByText(/não passou na verificação/)).toBeInTheDocument();
  });

  it('payload d malformado (link adulterado) mostra o alerta de verificação', async () => {
    window.location.hash = '#/verificar?d=payload-adulterado-que-nao-decodifica';
    render(<App />);
    expect(await screen.findByText(/não passou na verificação/)).toBeInTheDocument();
    expect(screen.getByText(/Não pague nada por este link/)).toBeInTheDocument();
  });
});

describe('VerificadorLink', () => {
  it('marca o exemplo de golpe como golpe', async () => {
    const user = userEvent.setup();
    render(<VerificadorLink />);
    await user.click(screen.getByRole('button', { name: /Golpe real — site clonado/ }));
    expect(await screen.findByText('É golpe — não clique')).toBeInTheDocument();
  });

  it('marca o site oficial como seguro', async () => {
    const user = userEvent.setup();
    render(<VerificadorLink />);
    await user.click(screen.getByRole('button', { name: /Site oficial dos Correios/ }));
    expect(await screen.findByText('Nenhum sinal de golpe encontrado')).toBeInTheDocument();
  });
});
