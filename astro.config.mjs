// Configuração do Astro. Troque SITE_URL pelo domínio final quando tiver o .com
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: process.env.SITE_URL || 'https://danuzioneto.pages.dev',
  trailingSlash: 'ignore',
  build: { format: 'directory', inlineStylesheets: 'always' },
  integrations: [sitemap()],
});
