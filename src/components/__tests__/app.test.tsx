// Testes de componente: o app monta, as abas navegam e o verificador marca o golpe.
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';
import VerificadorLink from '../../pages/VerificadorLink';

describe('App', () => {
  it('monta o painel da loja com os pedidos demo', () => {
    window.location.hash = '#/painel';
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Painel da loja' })).toBeInTheDocument();
    expect(screen.getByText(/Kit papelaria criativa/)).toBeInTheDocument();
  });

  it('abre a rota de verificação pelo hash', () => {
    window.location.hash = '#/verificar?pid=ev-20261209-demo1&sig=00';
    render(<App />);
    // Sem a chave certa a assinatura não bate — mas a página existe e avisa.
    expect(
      screen.getByText(/Pedido não encontrado|não passou na verificação/),
    ).toBeInTheDocument();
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
