// demo.ts — pedidos de demonstração PRÉ-ASSINADOS.
//
// A chave pública demo está embutida aqui (não é segredo). As assinaturas
// foram geradas fora do repositório com a chave privada demo, que foi
// DESCARTADA depois de assinar — ela nunca entra no código, no histórico
// nem em nenhum arquivo. Por isso os pedidos demo verificam sem que nenhum
// segredo exista no navegador: a verificação usa só a chave pública.
//
// Rotação em 25/12/2026: o nome do produto demo mudou e a assinatura
// antiga, calculada sobre o texto anterior, deixou de conferir. Um par
// novo foi gerado, os dois pedidos foram assinados de novo e a chave
// privada nova também foi descartada sem sair do processo gerador.
//
// A loja demo ("Papelaria Horizonte") é fictícia e os dados são sintéticos.
// Os pedidos reais da loja usam o cofre dela (keyvault.ts), nunca esta chave.

import type { StoredOrder } from './orders';

export const DEMO_PUBLIC_KEY_PARAM =
  'eyJ4IjoiNTBZV2dpQTAxOE5GNm94R1haSmZGVVNTZVVZQ0JmX000U2NGdk5ua3NmQSIsInkiOiI3dkF6eElKNWNFVUVIS2NMd1d2UllXOG1Tek9IVFcxTVJQQTlrYXpTNzkwIn0';

export const DEMO_ORDERS: StoredOrder[] = [
  {
    id: 'ev-20261209-demo1',
    storeName: 'Papelaria Horizonte (DEMO)',
    storeCnpj: '12.345.678/0001-95',
    storePixKey: 'contato@papelariahorizonte.com.br',
    customerName: 'Ana Souza',
    product: 'Kit papelaria criativa, 12 itens',
    valueCents: 8990,
    trackingCode: 'AA123456789BR',
    status: 'em_transito',
    createdAt: '2026-12-08T10:00:00.000Z',
    sig: 'wa2B7d5d4obk2Xghb3eJ_gsGWhb2NQNL7dTuUeV41VeKZ_D4cvDrCa_y3s01nRlBdHfgUg8Mj6z8uQPsPs24Ew',
    pub: DEMO_PUBLIC_KEY_PARAM,
  },
  {
    id: 'ev-20261210-demo2',
    storeName: 'Papelaria Horizonte (DEMO)',
    storeCnpj: '12.345.678/0001-95',
    storePixKey: 'contato@papelariahorizonte.com.br',
    customerName: 'Carlos Mendes',
    product: 'Caderno artesanal capa dura',
    valueCents: 5490,
    trackingCode: 'BR987654321BR',
    status: 'saiu_para_entrega',
    createdAt: '2026-12-09T10:00:00.000Z',
    sig: 'MiQ1_RvbuFL_4XfcE08m2CDTUe2FoevQj_lWx6j-iA4IkqebU3VhsGWqXfqQ6SbpqDeNvAZVYTw2yriMt71gdQ',
    pub: DEMO_PUBLIC_KEY_PARAM,
  },
];
