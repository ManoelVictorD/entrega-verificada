// Pedido + assinatura ECDSA: o selo tem que quebrar com qualquer adulteração.
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  assessOrderSignature, canTransition, decodeOrderPayload, encodeOrderPayload, formatBrl,
  legacySignedMessage, newOrderId, nextStatus, orderSchema, publicKeyParam, signedMessage,
  signOrder, verifyLinkHash, verifyOrderSignature, whatsappMessage, type Order, type StoredOrder,
} from '../orders';
import { exportPublicKey, generateKeyPair, publicKeyFingerprint, signMessage } from '../signing';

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
      { status: 'entregue' }, // status assinado (v3): adulterar quebra
      { createdAt: '2026-12-11T10:00:00.000Z' },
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

describe('âncora de identidade e payload do link (auditoria 14/12)', () => {
  it('atacante com par próprio assina dados da loja vítima: consistente, mas loja NÃO confirmada', async () => {
    const loja = await generateKeyPair();
    const atacante = await generateKeyPair();
    const order = baseOrder();
    // O golpista assina nome/CNPJ/Pix da vítima com a chave DELE.
    const sigAtacante = await signOrder(atacante.privateKey, order);
    const pubAtacante = publicKeyParam(await exportPublicKey(atacante.publicKey));
    const fpLoja = await publicKeyFingerprint(await exportPublicKey(loja.publicKey));

    const semConferencia = await assessOrderSignature(pubAtacante, order, sigAtacante);
    expect(semConferencia.valid).toBe(true); // consistência apenas
    expect(semConferencia.identityConfirmed).toBe(false);
    expect(semConferencia.fingerprint).not.toBe(fpLoja);

    // Conferindo contra o fingerprint oficial da loja: continua NÃO confirmada.
    const conferido = await assessOrderSignature(pubAtacante, order, sigAtacante, fpLoja);
    expect(conferido.identityConfirmed).toBe(false);

    // A loja de verdade, com o fingerprint dela conferido: confirmada.
    const sigLoja = await signOrder(loja.privateKey, order);
    const pubLoja = publicKeyParam(await exportPublicKey(loja.publicKey));
    const ok = await assessOrderSignature(pubLoja, order, sigLoja, fpLoja.toLowerCase());
    expect(ok.valid).toBe(true);
    expect(ok.identityConfirmed).toBe(true);
    // Prefixo do fingerprint não confirma (comparação do hash inteiro).
    const prefixo = await assessOrderSignature(pubLoja, order, sigLoja, fpLoja.slice(0, 19));
    expect(prefixo.identityConfirmed).toBe(false);
  });

  it('canonicalização v3 não colide onde o join legado colidia', () => {
    const a = baseOrder({ customerName: 'Ana|Kit', product: 'caderno' });
    const b = baseOrder({ customerName: 'Ana', product: 'Kit|caderno' });
    expect(legacySignedMessage(a)).toBe(legacySignedMessage(b)); // a colisão antiga
    expect(signedMessage(a)).not.toBe(signedMessage(b)); // JSON canônico separa
  });

  it('link antigo (v2) verifica como legado: status fora da assinatura é sinalizado', async () => {
    const kp = await generateKeyPair();
    const order = baseOrder();
    const sigLegada = await signMessage(kp.privateKey, legacySignedMessage(order));
    const pub = publicKeyParam(await exportPublicKey(kp.publicKey));
    const r = await assessOrderSignature(pub, { ...order, status: 'entregue' }, sigLegada);
    expect(r.valid).toBe(true);
    expect(r.legacy).toBe(true);
  });

  it('payload completo viaja no link e abre sem o armazenamento da loja', async () => {
    const kp = await generateKeyPair();
    const order = baseOrder();
    const stored: StoredOrder = {
      ...order,
      sig: await signOrder(kp.privateKey, order),
      pub: publicKeyParam(await exportPublicKey(kp.publicKey)),
    };
    const hash = verifyLinkHash(stored);
    expect(hash.startsWith('#/verificar?d=')).toBe(true);
    const decoded = decodeOrderPayload(encodeOrderPayload(stored));
    expect(decoded).toEqual(stored);
    expect(await verifyOrderSignature(decoded!.pub, decoded!, decoded!.sig)).toBe(true);
    // Payload adulterado (valor trocado) não verifica.
    const adulterado = decodeOrderPayload(encodeOrderPayload({ ...stored, valueCents: 6769 }));
    expect(await verifyOrderSignature(adulterado!.pub, adulterado!, adulterado!.sig)).toBe(false);
    // Lixo, excesso e campo extra são recusados (fail-closed).
    expect(decodeOrderPayload('não-é-payload!')).toBeNull();
    expect(decodeOrderPayload('A'.repeat(5000))).toBeNull();
    const comExtra = Buffer.from(JSON.stringify({ ...stored, admin: true })).toString('base64url');
    expect(decodeOrderPayload(comExtra)).toBeNull();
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
