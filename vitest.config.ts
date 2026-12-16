import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: ['src/lib/**'],
      thresholds: { statements: 89, branches: 83, functions: 96, lines: 93 },
    },
    
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    // Testes de componente com Dexie/jsdom levam ~2 s cada; o padrão de 5 s
    // do Vitest é curto sob carga do CI e já causou flakiness local.
    testTimeout: 15000,
    hookTimeout: 15000,
  },
});
