import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'

function getSignaKey() {
  try {
    const cfg = JSON.parse(readFileSync(join(homedir(), '.claude', '.mcp.json'), 'utf8'))
    const auth = cfg?.mcpServers?.signa?.headers?.Authorization ?? ''
    return auth.startsWith('Bearer ') ? auth.slice(7) : auth
  } catch {
    return process.env.SIGNA_API_KEY ?? ''
  }
}

const SIGNA_KEY = getSignaKey()

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/signa-mcp': {
        target: 'https://app.getsigna.ai',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/signa-mcp/, '/mcp'),
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => {
            proxyReq.setHeader('Authorization', `Bearer ${SIGNA_KEY}`)
            proxyReq.setHeader('Content-Type', 'application/json')
            proxyReq.setHeader('Accept', 'application/json, text/event-stream')
          })
        },
      },
    },
  },
})
