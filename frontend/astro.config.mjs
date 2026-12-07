// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  server: { port: 3007 },
  // Oculta la barra flotante de desarrollo de Astro: tapaba botones durante las pruebas con usuarios
  devToolbar: { enabled: false },
  vite: { plugins: [tailwindcss()] },
});
