// Pedido + assinatura HMAC: o selo tem que quebrar com qualquer adulteração.
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  canTransition, formatBrl, newOrderId, nextStatus, orderSchema,
  signOrder, verifyOrderSignature, whatsappMessage, type Order,
} from '../orders';

const SECRET = 'chave-de-teste-da-loja-0123456789abcdef';

function baseOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'ev-20261210-abcd',
    storeName: 'Papelaria Horizonte',
    storeCnpj: '12.345.678/0001-95',
    storePixKey: 'contato@papelariahorizonte.com.br',
    customerName: 'Ana Souza',
    product: 'Kit papelaria criativa',
    valueCents: 8990,
    trackingCode: 'AA123456789BR',
    status: 'postado',
    createdAt: '2026-12-10T10:00:00.000Z',
    ...overrides,
  };
}

describe('assinatura HMAC do pedido', () => {
  it('assinatura válida verifica', () => {
    const order = baseOrder();
    const sig = signOrder(SECRET, order);
    expect(sig).toMatch(/^[0-9a-f]{32}$/);
    expect(verifyOrderSignature(SECRET, order, sig)).toBe(true);
  });

  it('qualquer campo adulterado quebra o selo', () => {
    const order = baseOrder();
    const sig = signOrder(SECRET, order);
    const tampered: Array<Partial<Order>> = [
      { valueCents: 6769 }, // o valor da "taxa" do golpe
      { storePixKey: 'golpista@pix-falso.com' },
      { trackingCode: 'ZZ999999999BR' },
      { storeCnpj: '98.765.432/0001-10' },
      { product: 'Taxa de entrega' },
      { customerName: 'Vítima' },
      { id: 'ev-20261210-zzzz' },
    ];
    for (const change of tampered) {
      expect(verifyOrderSignature(SECRET, { ...order, ...change }, sig)).toBe(false);
    }
  });

  it('chave errada não verifica', () => {
    const order = baseOrder();
    const sig = signOrder(SECRET, order);
    expect(verifyOrderSignature('outra-chave', order, sig)).toBe(false);
  });

  it('assinatura ausente, curta ou malformada é falsa (fail-closed)', () => {
    const order = baseOrder();
    expect(verifyOrderSignature(SECRET, order, '')).toBe(false);
    expect(verifyOrderSignature(SECRET, order, 'abc')).toBe(false);
    expect(verifyOrderSignature(SECRET, order, 'zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz')).toBe(false);
    expect(verifyOrderSignature(SECRET, order, 'ABCDEF0123456789ABCDEF0123456789')).toBe(false);
  });

  it('a mesma chave em dois pedidos dá assinaturas diferentes', () => {
    const a = signOrder(SECRET, baseOrder());
    const b = signOrder(SECRET, baseOrder({ id: 'ev-20261210-efgh', valueCents: 100 }));
    expect(a).not.toBe(b);
  });

  it('propriedade: assinatura é determinística', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 40 }), (secret) => {
        const order = baseOrder();
        expect(signOrder(secret, order)).toBe(signOrder(secret, order));
      }),
      { numRuns: 25 },
    );
  });
});

describe('schema do pedido (Zod)', () => {
  it('aceita pedido válido', () => {
    expect(orderSchema.safeParse(baseOrder()).success).toBe(true);
  });
  it('rejeita CNPJ inválido, Pix inválida e rastreio inválido', () => {
    expect(orderSchema.safeParse(baseOrder({ storeCnpj: '11.111.111/1111-11' })).success).toBe(false);
    expect(orderSchema.safeParse(baseOrder({ storePixKey: 'chave??' })).success).toBe(false);
    expect(orderSchema.safeParse(baseOrder({ trackingCode: 'ABC123' })).success).toBe(false);
  });
  it('rejeita valor zero ou negativo', () => {
    expect(orderSchema.safeParse(baseOrder({ valueCents: 0 })).success).toBe(false);
    expect(orderSchema.safeParse(baseOrder({ valueCents: -100 })).success).toBe(false);
  });
  it('normaliza o rastreio para maiúsculas', () => {
    const parsed = orderSchema.safeParse(baseOrder({ trackingCode: ' aa123456789br ' }));
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.trackingCode).toBe('AA123456789BR');
  });
});

describe('máquina de estados', () => {
  it('só avança um passo por vez', () => {
    expect(canTransition('criado', 'postado')).toBe(true);
    expect(canTransition('postado', 'em_transito')).toBe(true);
    expect(canTransition('criado', 'em_transito')).toBe(false); // pular etapa
    expect(canTransition('entregue', 'postado')).toBe(false); // voltar
    expect(canTransition('entregue', 'entregue')).toBe(false);
  });
  it('nextStatus chega ao fim e para', () => {
    expect(nextStatus('criado')).toBe('postado');
    expect(nextStatus('saiu_para_entrega')).toBe('entregue');
    expect(nextStatus('entregue')).toBeNull();
  });
});

describe('formatação e mensagem', () => {
  it('formata R$ em pt-BR', () => {
    expect(formatBrl(8990)).toBe('R$ 89,90');
    expect(formatBrl(6769)).toBe('R$ 67,69');
  });
  it('id do pedido tem o formato EV-AAAAMMDD-XXXX', () => {
    expect(newOrderId(new Date('2026-12-10T10:00:00Z'))).toMatch(/^ev-20261210-[a-z0-9]{4}$/);
    expect(newOrderId()).not.toBe(newOrderId());
  });
  it('mensagem de WhatsApp traz link, rastreio e aviso de taxa', () => {
    const url = 'https://manoelvictord.github.io/entrega-verificada/#/verificar?pid=ev-1&sig=abc';
    const msg = whatsappMessage(baseOrder(), url);
    expect(msg).toContain(url);
    expect(msg).toContain('AA123456789BR');
    expect(msg).toContain('nunca pede taxa extra');
  });
});
