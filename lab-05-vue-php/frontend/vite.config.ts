import {defineConfig} from 'vitest/config';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  // main.ts uses an inline template, which needs the Vue build that includes the compiler.
  resolve: {alias: {vue: 'vue/dist/vue.esm-bundler.js'}},
  server: {
    proxy: {'/api': 'http://backend:8000'},
    watch: {usePolling: true, interval: 500},
  },
  test: {
    include: ['tests/**/*.spec.ts'],
    environment: 'jsdom',
    // Same origin as the fake API started by the tests, so relative /api URLs reach it.
    environmentOptions: {jsdom: {url: 'http://127.0.0.1:3999/'}},
  },
});
