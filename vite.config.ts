import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/entrega-verificada/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // script-defer: o registro do SW não bloqueia o primeiro paint
      // (o skeleton de carregamento aparece antes do JS do app).
      injectRegister: 'script-defer',
      includeAssets: ['icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'],
      manifest: {
        background_color: '#F7F3EA',
        description:
          'Página de entrega verificada por pedido: a loja gera um link com assinatura HMAC (marca + CNPJ + rastreio oficial + chave Pix verificada) e o cliente confere a autenticidade antes de pagar. Verificador de link suspeito incluído. Tudo local, em pt-BR.',
        display: 'standalone',
        icons: [
          {
            purpose: 'any',
            sizes: '192x192',
            src: 'icons/icon-192.png',
            type: 'image/png',
          },
          {
            purpose: 'any',
            sizes: '512x512',
            src: 'icons/icon-512.png',
            type: 'image/png',
          },
          {
            purpose: 'maskable',
            sizes: '512x512',
            src: 'icons/maskable-512.png',
            type: 'image/png',
          },
        ],
        lang: 'pt-BR',
        name: 'Entrega Verificada',
        short_name: 'Entrega Verificada',
        start_url: '/entrega-verificada/',
        theme_color: '#14532D',
      },
      registerType: 'autoUpdate',
      workbox: {
        // O app é pt-BR: só os subconjuntos latinos das fontes entram no
        // pré-cache. Os demais subconjuntos só inchariam o cache offline.
        // A29: o service worker cacheia SÓ shell e assets públicos — não há
        // API nem dado de usuário em cache (tudo vive no localStorage).
        globIgnores: [
          '**/*-cyrillic-*.woff2',
          '**/*-greek-*.woff2',
          '**/*-vietnamese-*.woff2',
        ],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
    }),
  ],
});
