/**
 * App.tsx — concha do app: cabeçalho com o selo, navegação por abas e rodapé.
 *
 * Rotas por hash (o site é estático no GitHub Pages — não há roteador de
 * servidor): #/painel · #/criar · #/verificar?d=… · #/link ·
 * #/como-funciona. O link que a loja compartilha no WhatsApp é
 * `#/verificar?d=…`, onde `d` é o payload assinado COMPLETO do pedido
 * (dados + assinatura ECDSA + chave pública, nenhum segredo) — abre em
 * qualquer aparelho, sem servidor e sem depender do navegador da loja.
 * Links antigos `#/verificar?pid=…&sig=…&pub=…` continuam aceitos
 * (buscam o pedido local; marcados como legados na tela). A assinatura
 * prova consistência; a identidade da loja só fecha com o fingerprint
 * da chave conferido contra o canal oficial da loja (Verificar.tsx).
 */
import { useCallback, useEffect, useState } from 'react';
import Painel from './pages/Painel';
import CriarPedido from './pages/CriarPedido';
import Verificar from './pages/Verificar';
import VerificadorLink from './pages/VerificadorLink';
import ComoFunciona from './pages/ComoFunciona';
import { loadOrders, loadStoreProfile, saveOrders, seedDemoOrders } from './lib/store';
import type { StoredOrder } from './lib/orders';

export type Route =
  | { name: 'painel' }
  | { name: 'criar' }
  | { name: 'verificar'; pid: string; sig: string; pub: string; d: string }
  | { name: 'link' }
  | { name: 'como-funciona' };

export function parseHash(hash: string): Route {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const [path, query = ''] = raw.split('?');
  const params = new URLSearchParams(query);
  if (path === '/verificar' || path === 'verificar') {
    return { name: 'verificar', pid: params.get('pid') ?? '', sig: params.get('sig') ?? '', pub: params.get('pub') ?? '', d: params.get('d') ?? '' };
  }
  if (path === '/criar' || path === 'criar') return { name: 'criar' };
  if (path === '/link' || path === 'link') return { name: 'link' };
  if (path === '/como-funciona' || path === 'como-funciona') return { name: 'como-funciona' };
  return { name: 'painel' };
}

export function routeHref(route: Route): string {
  switch (route.name) {
    case 'verificar':
      return route.d
        ? `#/verificar?d=${encodeURIComponent(route.d)}`
        : `#/verificar?pid=${encodeURIComponent(route.pid)}&sig=${encodeURIComponent(route.sig)}&pub=${encodeURIComponent(route.pub)}`;
    case 'criar':
      return '#/criar';
    case 'link':
      return '#/link';
    case 'como-funciona':
      return '#/como-funciona';
    default:
      return '#/painel';
  }
}

const TABS: Array<{ route: Route; label: string }> = [
  { route: { name: 'painel' }, label: 'Painel da loja' },
  { route: { name: 'criar' }, label: 'Criar pedido' },
  { route: { name: 'link' }, label: 'Verificador de link' },
  { route: { name: 'como-funciona' }, label: 'Como funciona' },
];

export default function App() {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  const [orders, setOrders] = useState<StoredOrder[]>(() => loadOrders());
  const [seeded, setSeeded] = useState(false);

  useEffect(() => {
    const onHash = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Primeira abertura: carrega os pedidos de demonstração (loja fictícia,
  // dados sintéticos) para o painel não abrir vazio. A loja apaga com 1 clique.
  useEffect(() => {
    if (orders.length === 0 && !seeded) {
      const demo = seedDemoOrders();
      saveOrders(demo);
      setOrders(demo);
      setSeeded(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateOrders = useCallback((next: StoredOrder[]) => {
    saveOrders(next);
    setOrders(next);
  }, []);

  const profile = loadStoreProfile();

  return (
    <div className="paper-texture min-h-screen">
      <header className="border-b-2 border-seal-900 bg-card/80">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-4 py-4">
          <a href="#/painel" className="flex items-center gap-3" aria-label="Entrega Verificada — início">
            <span className="relative inline-flex h-12 w-12 items-center justify-center rounded-full bg-seal-900 text-paper" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
              <span className="seal-spin absolute inset-0 rounded-full border-2 border-dashed border-gold-600" />
            </span>
            <span>
              <span className="font-display block text-2xl leading-none font-bold text-seal-900">Entrega Verificada</span>
              <span className="block text-xs font-semibold tracking-wide text-ink-soft uppercase">
                A loja prova que é ela — antes de você pagar
              </span>
            </span>
          </a>
          <p className="ml-auto hidden max-w-xs text-right text-xs leading-snug text-ink-soft md:block">
            Página de entrega verificada por pedido: marca, CNPJ, rastreio oficial e chave Pix
            — com assinatura conferível e fingerprint da loja para confirmar a identidade.
          </p>
        </div>
        <nav className="mx-auto flex max-w-5xl flex-wrap gap-1 px-4 pb-3" aria-label="Navegação principal">
          {TABS.map(({ route: tabRoute, label }) => {
            const active =
              route.name === tabRoute.name ||
              (route.name === 'verificar' && tabRoute.name === 'painel');
            return (
              <a
                key={label}
                href={routeHref(tabRoute)}
                aria-current={active ? 'page' : undefined}
                className={
                  active
                    ? 'rounded-full bg-seal-900 px-4 py-2 text-sm font-semibold text-paper'
                    : 'rounded-full border border-seal-900/30 px-4 py-2 text-sm font-semibold text-seal-900 hover:bg-seal-100'
                }
              >
                {label}
              </a>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {route.name === 'painel' && (
          <Painel orders={orders} onChange={updateOrders} profile={profile} />
        )}
        {route.name === 'criar' && (
          <CriarPedido
            orders={orders}
            onChange={updateOrders}
            profile={profile}
          />
        )}
        {route.name === 'verificar' && <Verificar pid={route.pid} sig={route.sig} pub={route.pub} d={route.d} />}
        {route.name === 'link' && <VerificadorLink />}
        {route.name === 'como-funciona' && <ComoFunciona />}
      </main>

      <footer className="mx-auto max-w-5xl px-4 pb-8">
        <div className="rule-double pt-4 text-xs leading-relaxed text-ink-soft">
          <p>
            <strong className="text-ink">Entrega Verificada</strong> — tudo acontece no seu
            navegador: nenhum dado sai daqui, não há conta nem servidor. O golpe clonado dos
            Correios (ESET, 07/12/2026) cobrava R$ 67,69 de “taxa” por Pix; os Correios não
            cobram taxa de entrega por Pix em link de mensagem. Em caso de dúvida, confirme
            com a loja por outro canal.
          </p>
          <p className="mt-2">
            Código aberto (MIT) ·{' '}
            <a className="underline" href="https://github.com/ManoelVictorD/entrega-verificada">
              github.com/ManoelVictorD/entrega-verificada
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
