// tracking.ts — código de rastreio dos Correios (padrão S10 da UPU).
// Formato: 2 letras (serviço) + 9 dígitos (série) + 2 letras (país, BR).
// Ex.: AA123456789BR. O código sozinho NÃO prova nada — a prova é a
// assinatura ECDSA do pedido (ver orders.ts); o código aqui só é validado
// no formato, para a loja não gerar link com erro de digitação.

/** Normaliza (maiúsculas, sem espaços) e valida o formato S10. */
export function isValidTrackingCode(code: string): boolean {
  const normalized = code.trim().toUpperCase();
  return /^[A-Z]{2}\d{9}[A-Z]{2}$/.test(normalized);
}

/** Normaliza o código (maiúsculas, sem espaços). */
export function normalizeTrackingCode(code: string): string {
  return code.trim().toUpperCase();
}

/** URL oficial de rastreio dos Correios para o código (domínio oficial). */
export function officialTrackingUrl(code: string): string {
  return `https://rastreamento.correios.com.br/app/index.php?objeto=${encodeURIComponent(normalizeTrackingCode(code))}`;
}

/**
 * Linha do tempo DETERMINÍSTICA do rastreio (demo local): os eventos são
 * derivados do hash do código + data de criação, para o mesmo pedido
 * sempre mostrar a mesma linha do tempo. Em produção, a loja consultaria
 * a API oficial dos Correios — aqui não há back-end nem chamada externa
 * (nada sai do navegador; ver THREAT-MODEL §4).
 */
export interface TrackingEvent {
  label: string;
  place: string;
  at: string; // ISO
  done: boolean;
}

const HUBS = ['São Paulo — SP', 'Belo Horizonte — MG', 'Curitiba — PR', 'Campinas — SP'];

export function trackingTimeline(code: string, createdAtIso: string, statusIndex: number): TrackingEvent[] {
  const seed = [...normalizeTrackingCode(code)].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const created = new Date(createdAtIso).getTime();
  const day = 24 * 60 * 60 * 1000;
  const hub = HUBS[seed % HUBS.length];
  const steps: Array<[string, string, number]> = [
    ['Objeto postado', 'Agência dos Correios', 0],
    ['Objeto em trânsito', hub, 1 * day],
    ['Objeto em trânsito', 'Centro de distribuição — destino', 2 * day],
    ['Objeto saiu para entrega', 'Unidade de entrega — destino', 3 * day],
    ['Objeto entregue', 'Entregue ao destinatário', 3 * day + 5 * 60 * 60 * 1000],
  ];
  return steps.map(([label, place, offset], i) => ({
    label,
    place,
    at: new Date(created + offset).toISOString(),
    done: i <= statusIndex,
  }));
}
