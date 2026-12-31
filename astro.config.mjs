import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// ---------------------------------------------------------------------------
//  GitHub Pages user site. If your repo is `USER.github.io`, set below to
//  'https://USER.github.io/' — user sites are served from the root, no base.
// ---------------------------------------------------------------------------
const SITE = 'https://x0r1t.github.io/';

export default defineConfig({
  site: SITE,
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [sitemap()],
  markdown: {
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark-dimmed' },
      wrap: true,
    },
  },
});
