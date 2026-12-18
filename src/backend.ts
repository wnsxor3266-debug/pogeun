import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

// Only the public client key may enter the Vite bundle. For local integration
// tests the CLI also supplies an older JWT whose role must explicitly be anon.
function publicKey(value: string) {
  if (value.startsWith('sb_publishable_')) return true
  try {
    const payload = value.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(payload)).role === 'anon'
  } catch { return false }
}

function safeEndpoint(value: string) {
  try {
    const target = new URL(value)
    return !target.username && !target.password && (target.protocol === 'https:' ||
      (target.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(target.hostname)))
  } catch { return false }
}

export const backend = url && key && safeEndpoint(url) && publicKey(key)
  ? createClient(url, key, {
    auth: {
      flowType: 'pkce',
      detectSessionInUrl: false,
      autoRefreshToken: true,
      persistSession: true,
      storageKey: 'pogeun.auth.' + new URL(url).host,
    },
  }) : null

export function requireBackend() {
  if (!backend) throw new Error('회원 서비스를 연결하지 못했어요.')
  return backend
}

// Bind each operation to the session that opened the view, including if a
// second tab signs in as another user while the request is being prepared.
export async function memberToken(userId: string) {
  const { data, error } = await requireBackend().auth.getSession()
  if (error || !data.session || data.session.user.id !== userId) {
    throw new Error('로그인 상태가 바뀌었어요. 다시 로그인해 주세요.')
  }
  return 'Bearer ' + data.session.access_token
}
