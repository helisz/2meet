import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Use relative base so GitHub Pages works under /<repo>/ or a custom domain seamlessly.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
  },
});
