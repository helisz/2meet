import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function buildVersionHK(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '00';

  return `${get('year')}${get('month')}${get('day')}${get('hour')}${get('minute')}`;
}

// Use /2meet/ base for GitHub Pages BrowserRouter (override via VITE_BASE_PATH for custom root domains)
export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/2meet/',
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(buildVersionHK()),
  },
  server: {
    port: 5173,
  },
});
