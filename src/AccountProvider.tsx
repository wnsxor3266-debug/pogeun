import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { AccountContext, type Account, type Member } from './account'
import { backend, requireBackend } from './backend'

const invalidLink = '링크가 만료됐거나 요청한 브라우저와 달라요. 이미 가입을 확인했다면 로그인해 주세요. 비밀번호를 잊었다면 재설정 메일을 다시 요청해 주세요.'
const authFailure = '로그인할 수 없어요. 이메일과 비밀번호를 확인하고 이메일 인증을 마쳐 주세요.'
const deliveryFailure = '요청을 처리하지 못했어요. 이메일 주소를 확인하고 잠시 후 다시 시도해 주세요.'
const callbackUrl = location.origin + '/?auth=confirm'
const resetUrl = location.origin + '/?auth=reset'
const params = new URLSearchParams(location.search)
const isCallback = Boolean(params.has('auth') || params.has('code') || params.has('error_code'))
if (isCallback) history.replaceState(null, '', '/#account')

function check(error: { code?: string; status?: number } | null, fallback: string) {
  if (!error) return
  if (error.status === 429 || error.code === 'over_email_send_rate_limit') {
    throw new Error('요청이 많아요. 잠시 후 다시 시도해 주세요.')
  }
  if (error.code === 'weak_password' || error.code === 'same_password') {
    throw new Error('기존에 쓰지 않은 더 안전한 비밀번호를 입력해 주세요.')
  }
  throw new Error(fallback)
}

// UI identity only. Authorization is enforced by Supabase and the DB.
function toMember(session: Session | null): Member | null {
  if (!session) return null
  try {
    const payload = session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const sessionId = JSON.parse(atob(payload)).session_id
    if (typeof sessionId !== 'string' || !sessionId) return null
    return { id: session.user.id, email: session.user.email, sessionId }
  } catch { return null }
}

// Persist only the opaque session identifier for a reload in the same tab.
const recoveryKey = 'pogeun.auth.recovery'
function readRecovery() {
  try { return sessionStorage.getItem(recoveryKey) } catch { return null }
}

// Exchange an email code only once even if StrictMode remounts the provider.
async function initialize() {
  const client = requireBackend()
  if (isCallback) {
    const code = params.get('code')
    const flowId = params.get('sb_flow_id')
    if (code) {
      const result = await client.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined)
      if (!result.error && result.data.session) {
        const recovery = params.get('auth') === 'reset' ||
          ('redirectType' in result.data && result.data.redirectType === 'recovery')
        return { user: toMember(result.data.session), recovery, callbackError: '' }
      }
    }
  }
  const result = await client.auth.getSession()
  const user = toMember(result.data.session)
  return { user, recovery: Boolean(user && user.sessionId === readRecovery()), callbackError: isCallback ? invalidLink : '' }
}
const initial = backend ? initialize().catch(() => ({
  user: null, recovery: false, callbackError: '회원 정보를 확인하지 못했어요. 연결 후 다시 시도해 주세요.',
})) : null

export default function AccountProvider({children}: {children: ReactNode}) {
  const [loading, setLoading] = useState(Boolean(backend))
  const [user, setUser] = useState<Member | null>(null)
  const [resetSession, setResetSession] = useState<string | null>(null)
  const recovery = Boolean(user && resetSession && resetSession === user.sessionId)
  const [callbackError, setCallbackError] = useState('')

  useEffect(() => {
    if (loading) return
    try {
      if (recovery && resetSession) sessionStorage.setItem(recoveryKey, resetSession)
      else sessionStorage.removeItem(recoveryKey)
    } catch { /* In-memory recovery still works without browser storage. */ }
  }, [loading, recovery, resetSession])

  useEffect(() => {
    if (!initial || !backend) return
    let alive = true
    let unwatch: (() => void) | undefined
    const client = backend
    void initial.then(state => {
      if (!alive) return
      setUser(state.user)
      setResetSession(state.recovery && state.user ? state.user.sessionId : null)
      setCallbackError(state.callbackError)
      setLoading(false)
      const { data } = client.auth.onAuthStateChange((event, session) => {
        if (!alive) return
        const next = toMember(session)
        setUser(next)
        setResetSession(previous => previous === next?.sessionId ? previous : null)
        if (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') return
        setCallbackError('')
        if (event === 'PASSWORD_RECOVERY' && next) {
          setResetSession(next.sessionId)
          location.hash = 'account'
        }
      })
      unwatch = () => data.subscription.unsubscribe()
    })
    return () => { alive = false; unwatch?.() }
  }, [])

  async function signOut() {
    const { error } = await requireBackend().auth.signOut({scope: 'local'})
    // SIGNED_OUT owns the local state. A late response may arrive after a
    // different account has signed in through another tab.
    check(error, '이 기기에서 로그아웃했어요. 연결 문제로 서버의 세션 종료는 확인하지 못했어요.')
  }

  const value: Account = {
    configured: Boolean(backend), user, recovery, loading, callbackError,
    async signUp(email, password) {
      setCallbackError('')
      const { error } = await requireBackend().auth.signUp({
        email, password, options: {
          emailRedirectTo: callbackUrl,
          data: { account_notice: 'v1', over_14: true, agreed_at: new Date().toISOString() },
        },
      })
      check(error, deliveryFailure)
    },
    async signIn(email, password) {
      setCallbackError('')
      const { error } = await requireBackend().auth.signInWithPassword({ email, password })
      check(error, authFailure)
    },
    async resend(email) {
      setCallbackError('')
      const { error } = await requireBackend().auth.resend({ type: 'signup', email, options: { emailRedirectTo: callbackUrl } })
      check(error, deliveryFailure)
    },
    async requestReset(email) {
      setCallbackError('')
      const { error } = await requireBackend().auth.resetPasswordForEmail(email, {redirectTo: resetUrl})
      check(error, deliveryFailure)
    },
    async verifyCode(email, token, type) {
      setCallbackError('')
      const invalid = '인증 번호가 올바르지 않거나 만료됐어요. 최근에 받은 메일을 확인해 주세요.'
      if (!/^[0-9]{6,10}$/.test(token)) throw new Error(invalid)
      const { data, error } = await requireBackend().auth.verifyOtp({ email, token, type })
      check(error, invalid)
      if (!data.session) throw new Error(invalid)
    },
    async changePassword(password) {
      if (!user || !recovery) throw new Error(invalidLink)
      const client = requireBackend()
      const current = await client.auth.getSession()
      const active = toMember(current.data.session)
      if (active?.id !== user.id || active.sessionId !== resetSession) throw new Error(invalidLink)
      const { error } = await client.auth.updateUser({password})
      check(error, '비밀번호를 변경하지 못했어요. 재설정 메일을 다시 요청해 주세요.')
      setResetSession(null)
      if (toMember((await client.auth.getSession()).data.session)?.sessionId !== active.sessionId) return
      const result = await client.auth.signOut({scope: 'global'})
      check(result.error, '비밀번호를 변경했어요. 계정 화면에서 로그아웃해 주세요.')
    },
    signOut,
    async deleteAccount(password) {
      if (!user?.email || recovery) throw new Error(authFailure)
      const client = requireBackend()
      const { data, error } = await client.auth.signInWithPassword({ email: user.email, password })
      check(error, '현재 비밀번호를 확인해 주세요.')
      if (!data.session || data.user.id !== user.id) throw new Error(authFailure)
      const result = await client.rpc('delete_pogeun_account').setHeader('Authorization', 'Bearer ' + data.session.access_token)
      check(result.error, '탈퇴하지 못했어요. 로그인 후 다시 시도해 주세요.')
      // Deletion has committed. A failed revocation request cannot undo it.
      if (toMember((await client.auth.getSession()).data.session)?.sessionId === toMember(data.session)?.sessionId) {
        await client.auth.signOut({scope: 'local'})
      }
    },
  }

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
}
