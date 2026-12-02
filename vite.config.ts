import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // GitHub Pages serves the site from /ruleprint-x/; Amplify and local dev serve it from /.
  base: process.env.GITHUB_PAGES === 'true' ? '/ruleprint-x/' : '/',
  plugins: [react(), tailwindcss()],
  server: { port: 5178 },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
