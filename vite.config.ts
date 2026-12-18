import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { clientSettings, pagesHeaders } from './build/headers.ts'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const { endpoint, key } = clientSettings(env, process.env)
  return {
    // Explicitly expose only the two validated browser settings.
    envPrefix: [],
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(endpoint),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(key),
    },
    plugins: [
      react(),
      {
        name: 'pogeun-pages-headers',
        apply: 'build',
        generateBundle() {
          this.emitFile({ type: 'asset', fileName: '_headers', source: pagesHeaders(endpoint) })
        },
      },
    ],
  }
})
