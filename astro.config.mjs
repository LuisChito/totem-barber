import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const site = process.env.PUBLIC_SITE_URL || 'https://totembarber.mx';

export default defineConfig({
  site,
  trailingSlash: 'ignore',
  integrations: [
    sitemap({ filter: (page) => !/\/(cita|404)\/?$/.test(page) }),
  ],
});
