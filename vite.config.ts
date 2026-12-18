import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

function isPublicKey(key: string) {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true
  try {
    const payload = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8'))
    return payload.role === 'anon'
  } catch { return false }
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const endpoint = env.VITE_SUPABASE_URL?.trim()
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (Boolean(endpoint) !== Boolean(key)) throw new Error('Supabase URL과 공개 키를 함께 설정해 주세요.')
  if (key && !isPublicKey(key)) throw new Error('브라우저에는 Supabase 공개 키만 사용할 수 있어요.')
  if (endpoint) {
    const url = new URL(endpoint)
    const loopback = ['127.0.0.1', 'localhost'].includes(url.hostname) && url.protocol === 'http:'
    if ((!loopback && url.protocol !== 'https:') || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
      throw new Error('Supabase 프로젝트의 HTTPS 주소를 확인해 주세요.')
    }
  }
  return { plugins: [react()] }
})
