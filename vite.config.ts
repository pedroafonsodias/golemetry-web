import { fileURLToPath, URL } from 'node:url'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [vue(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      host: env.VITE_DEV_HOST || 'localhost',
      // Dev only: the same-origin /api proxy, with the key injected here in
      // Node. The key never reaches the browser bundle.
      proxy: {
        '/api': {
          target: env.GOLEMETRY_API_BASE || 'https://golemetry.nexumbra.eu',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ''),
          headers: env.GOLEMETRY_API_KEY
            ? { 'x-api-key': env.GOLEMETRY_API_KEY }
            : {},
        },
      },
    },
    build: {
      target: 'es2020',
      sourcemap: false,
      chunkSizeWarningLimit: 900,
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  }
})
