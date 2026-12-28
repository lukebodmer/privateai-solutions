import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import rehypePlatformIcons from './src/lib/rehypePlatformIcons.mjs';

// `astro build` starts a Vite server of its own and pre-bundles dependencies
// in production mode. In the dev server's cache that would hand a running
// `pnpm dev` production React, and the admin island fails on its first hook.
const building = process.argv.includes('build');

// Pages that are not search results: the dev-only dashboard and the two
// post-form confirmations (which carry noindex through Base). Leaving them
// out keeps Google from finding them in the sitemap.
const UNLISTED = ['/admin/', '/book/thanks/', '/contact/thanks/'];

// The admin dashboard is dev-only. Astro emits every page it finds, so the
// production build drops it afterwards; /admin is then a 404 rather than a
// blank 200 page.
function dropAdmin() {
  return {
    name: 'drop-admin',
    hooks: {
      'astro:build:done': ({ dir }) =>
        rmSync(join(fileURLToPath(dir), 'admin'), { recursive: true, force: true }),
    },
  };
}

export default defineConfig({
  integrations: [
    tailwind(),
    react(),
    mdx(),
    sitemap({ filter: page => !UNLISTED.some(path => new URL(page).pathname.startsWith(path)) }),
    dropAdmin(),
  ],
  site: 'https://privateai.solutions',
  markdown: { rehypePlugins: [rehypePlatformIcons] },
  vite: {
    cacheDir: building ? 'node_modules/.vite-build' : 'node_modules/.vite',
  },
});
