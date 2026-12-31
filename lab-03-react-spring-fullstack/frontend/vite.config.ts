import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  // Only used when VITE_API_BASE_URL is empty: the page then calls /api on its own address.
  // The backend must see the address of the page, or it takes a PATCH for a request from another origin and rejects it.
  server: { proxy: { '/api': { target: process.env.API_URL ?? 'http://backend:8080', changeOrigin: false } } },
  test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' },
});
