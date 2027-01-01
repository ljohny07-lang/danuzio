// Configuração do Astro. Troque SITE_URL pelo domínio final quando tiver o .com
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: process.env.SITE_URL || 'https://danuzio.pages.dev',
  trailingSlash: 'ignore',
  build: { format: 'directory', inlineStylesheets: 'always' },
  prefetch: { prefetchAll: true, defaultStrategy: 'tap' },
  // MapLibre em arquivo separado: não muda a cada publicação, então o navegador reaproveita da visita anterior
  vite: { build: { rollupOptions: { output: { manualChunks(id) { if (id.includes('node_modules/maplibre-gl')) return 'maplibre'; } } } } },
  integrations: [sitemap({ filter: (p) => !/\/(fotos-equipe|teste-fotos|entrar|conta)\//.test(p) })],
});
