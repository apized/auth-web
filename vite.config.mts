import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [ react() ],
  build: {
    // The container image and .gitignore expect the static build in build/.
    outDir: 'build',
    emptyOutDir: true,
  },
  server: {
    // Kept from the Create React App setup so existing docs and bookmarks still work.
    port: 3000,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: [ './src/setupTests.ts' ],
  },
});
