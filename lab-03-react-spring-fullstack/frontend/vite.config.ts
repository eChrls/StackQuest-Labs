import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  // Only used when VITE_API_BASE_URL is empty: the page then calls /api on its own address.
  server: { proxy: { '/api': process.env.API_URL ?? 'http://backend:8080' } },
  test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' },
});
