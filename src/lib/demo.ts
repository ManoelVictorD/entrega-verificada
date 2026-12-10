// demo.ts — pedidos de demonstração PRÉ-ASSINADOS.
//
// A chave pública demo está embutida aqui (não é segredo). As assinaturas
// foram geradas fora do repositório com a chave privada demo, que foi
// DESCARTADA depois de assinar — ela nunca entra no código, no histórico
// nem em nenhum arquivo. Por isso os pedidos demo verificam sem que nenhum
// segredo exista no navegador: a verificação usa só a chave pública.
//
// A loja demo ("Papelaria Horizonte") é fictícia e os dados são sintéticos.
// Os pedidos reais da loja usam o cofre dela (keyvault.ts), nunca esta chave.

import type { StoredOrder } from './orders';

export const DEMO_PUBLIC_KEY_PARAM =
  'eyJ4IjoiWnctRHhtTFBSbTNxY3QybVFGS0hTZ3dYcXB1QU1venE0bEFYbnJiT0tHcyIsInkiOiJzMlZrVTVIMWVidUd2MXl0MnQyMEZ5VFFjSHQydzFhVVZrMm4zcHJ1Q2tvIn0';

export const DEMO_ORDERS: StoredOrder[] = [
  {
    id: 'ev-20261209-demo1',
    storeName: 'Papelaria Horizonte (DEMO)',
    storeCnpj: '12.345.678/0001-95',
    storePixKey: 'contato@papelariahorizonte.com.br',
    customerName: 'Ana Souza',
    product: 'Kit papelaria criativa — 12 itens',
    valueCents: 8990,
    trackingCode: 'AA123456789BR',
    status: 'em_transito',
    createdAt: '2026-12-08T10:00:00.000Z',
    sig: 'O79HGp-AqKhIryCbqZG8QTOtJ8DWDiiuOS3MAm5403OZvGhIhVaA7VAN0okw0l2E3F5Pe0sMNWxJTjDulyv91A',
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
    sig: 'WXoIUnl0JtlllHLiAU9w_OTvvnlyZ2a78gPEom3vSHJbN5OL2KfPl3XPlBjEcEj_gUJeNRAcnf8L_phoJO7H5A',
    pub: DEMO_PUBLIC_KEY_PARAM,
  },
];
