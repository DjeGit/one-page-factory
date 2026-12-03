import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  // JSX automatique (comme Next.js) pour pouvoir tester des composants.
  esbuild: { jsx: 'automatic' },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Le code du Royaume-Uni existe toujours (pause décembre 2026) : les tests le couvrent ; le défaut fr,es est vérifié à part (pipeline.test.ts).
    env: { PIPELINE_MARKETS: 'fr,es,uk' },
  },
});
