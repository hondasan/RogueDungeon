import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  css: {
    postcss: {
      plugins: []
    }
  },
  server: {
    host: true,
    port: 5173
  }
});
