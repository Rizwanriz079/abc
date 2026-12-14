import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const directory = relative => fileURLToPath(new URL(relative, import.meta.url));
export default defineConfig({
  root: directory('./'),
  publicDir: directory('../public/'),
  plugins: [react()],
  css: { postcss: { plugins: [] } },
  build: { outDir: directory('../dist-preview/'), emptyOutDir: true }
});
