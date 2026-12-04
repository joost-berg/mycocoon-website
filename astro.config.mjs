// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

const isProductionDomain = process.env.PUBLIC_SITE_URL === 'https://mycocoon.nl';
const isGitHubPages = process.env.GITHUB_PAGES === 'true';

// https://astro.build/config
export default defineConfig({
    site: isProductionDomain
        ? 'https://mycocoon.nl'
        : isGitHubPages
          ? 'https://joost-berg.github.io'
          : undefined,
    base: isProductionDomain ? '/' : isGitHubPages ? '/mycocoon-website' : '/',
    vite: {
        plugins: [tailwindcss()],
    },
});
