// Frame-buster (baseline A39): o GitHub Pages não permite cabeçalho HTTP,
// então `frame-ancestors` não pode ir na meta CSP — o navegador emite uma
// mensagem no console quando a diretiva vem por <meta>, e o console tem que
// ficar totalmente silencioso. A compensação é este frame-buster: se a
// página estiver dentro de um iframe, ela sai dele. Fica aqui, nas
// primeiras linhas do main.tsx, antes de montar o React — um <script>
// inline no index.html seria bloqueado pela CSP (`script-src 'self'`) e
// geraria erro no console.
try {
  if (window.top !== null && window.top !== window.self) {
    window.top.location.href = window.self.location.href;
  }
} catch {
  // Origem cruzada ou iframe sandboxed sem permissão de navegação: não dá
  // para sair do frame — nada a fazer, a página continua funcionando dentro
  // dele. O risco prático aqui é baixo: app sem login e sem ação sensível
  // acionável por framing (ver THREAT-MODEL §6).
}

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/inter';
import './index.css';
import App from './App';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
