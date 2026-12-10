// Pedido + assinatura ECDSA: o selo tem que quebrar com qualquer adulteração.
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  canTransition, formatBrl, newOrderId, nextStatus, orderSchema, publicKeyParam,
  signOrder, verifyOrderSignature, whatsappMessage, type Order, type StoredOrder,
} from '../orders';
import { exportPublicKey, generateKeyPair } from '../signing';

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

describe('assinatura ECDSA do pedido', () => {
  it('assinatura válida verifica com a chave pública do link', async () => {
    const kp = await generateKeyPair();
    const order = baseOrder();
    const sig = await signOrder(kp.privateKey, order);
    expect(sig).toMatch(/^[A-Za-z0-9_-]{86,88}$/);
    const pub = publicKeyParam(await exportPublicKey(kp.publicKey));
    expect(await verifyOrderSignature(pub, order, sig)).toBe(true);
  });

  it('qualquer campo adulterado quebra o selo', async () => {
    const kp = await generateKeyPair();
    const order = baseOrder();
    const sig = await signOrder(kp.privateKey, order);
    const pub = publicKeyParam(await exportPublicKey(kp.publicKey));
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
      expect(await verifyOrderSignature(pub, { ...order, ...change }, sig)).toBe(false);
    }
  });

  it('chave pública errada não verifica', async () => {
    const a = await generateKeyPair();
    const b = await generateKeyPair();
    const order = baseOrder();
    const sig = await signOrder(a.privateKey, order);
    const pubB = publicKeyParam(await exportPublicKey(b.publicKey));
    expect(await verifyOrderSignature(pubB, order, sig)).toBe(false);
  });

  it('assinatura ausente, curta ou malformada é falsa (fail-closed)', async () => {
    const kp = await generateKeyPair();
    const order = baseOrder();
    const pub = publicKeyParam(await exportPublicKey(kp.publicKey));
    expect(await verifyOrderSignature(pub, order, '')).toBe(false);
    expect(await verifyOrderSignature(pub, order, 'abc')).toBe(false);
    expect(await verifyOrderSignature(pub, order, 'z'.repeat(88))).toBe(false);
    expect(await verifyOrderSignature('', order, 'A'.repeat(88))).toBe(false);
    expect(await verifyOrderSignature('não-base64!', order, 'A'.repeat(88))).toBe(false);
  });

  it('propriedade: a mesma chave assina pedidos diferentes e cada um verifica', async () => {
    const kp = await generateKeyPair();
    const pub = publicKeyParam(await exportPublicKey(kp.publicKey));
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 100, max: 99999 }), async (cents) => {
        const order = baseOrder({ valueCents: cents });
        const sig = await signOrder(kp.privateKey, order);
        expect(await verifyOrderSignature(pub, order, sig)).toBe(true);
        expect(await verifyOrderSignature(pub, { ...order, valueCents: cents + 1 }, sig)).toBe(false);
      }),
      { numRuns: 10 },
    );
  });

  it('os pedidos demo pré-assinados verificam com a chave pública demo', async () => {
    const { DEMO_ORDERS } = await import('../demo');
    expect(DEMO_ORDERS.length).toBe(2);
    for (const demo of DEMO_ORDERS) {
      expect(await verifyOrderSignature(demo.pub, demo, demo.sig)).toBe(true);
      // Adulterar o valor quebra o selo demo (o golpe da "taxa").
      expect(await verifyOrderSignature(demo.pub, { ...demo, valueCents: 6769 }, demo.sig)).toBe(false);
    }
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
    const msg = whatsappMessage({ ...baseOrder(), sig: 'A'.repeat(88), pub: 'e30' } as StoredOrder, url);
    expect(msg).toContain(url);
    expect(msg).toContain('AA123456789BR');
    expect(msg).toContain('nunca pede taxa extra');
  });
});
