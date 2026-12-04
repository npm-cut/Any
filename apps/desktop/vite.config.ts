import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import electron from 'vite-plugin-electron'

export default defineConfig({
  // La app empaquetada carga index.html desde un archivo, asi que las rutas deben ser relativas
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    electron([
      { entry: 'electron/main.ts' },
      { entry: 'electron/preload.ts', onstart: (options) => options.reload() },
    ]),
  ],
})
