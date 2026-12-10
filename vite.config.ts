import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    watch: {
      // artifacts/ se remueve constantemente con la cosecha ETL en marcha
      // (miles de webp nuevos por tanda) y los datos/medios generados pesan
      // cientos de MB: el watcher se ahogaba y cada petición dev tardaba
      // 15-20s (evidencia 2026-12-10). Nada de eso es fuente del frontend.
      ignored: ['**/artifacts/**', '**/public/media/**', '**/public/data/**'],
    },
  },
  test: {
    environment: 'jsdom',
    css: false,
  },
});
