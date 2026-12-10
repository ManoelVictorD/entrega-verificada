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

  it('abre a rota de verificação com o selo válido do pedido demo', async () => {
    const demo = DEMO_ORDERS[0];
    window.location.hash = `#/verificar?pid=${demo.id}&sig=${demo.sig}&pub=${demo.pub}`;
    render(<App />);
    // A verificação é assíncrona (WebCrypto): primeiro "Verificando…", depois o selo.
    expect(await screen.findByText(/Selo de autenticidade válido/)).toBeInTheDocument();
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
