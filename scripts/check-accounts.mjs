// Run explicitly against a disposable, loopback-only Supabase with Mailpit.
// No service key, real inbox, hosted project or real identity is used.
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { createClient } from '@supabase/supabase-js'
import { loadEnv } from 'vite'

const env = loadEnv('development', process.cwd(), 'VITE_')
const api = new URL(env.VITE_SUPABASE_URL)
const mail = new URL(process.env.LOCAL_MAILPIT_URL || 'http://127.0.0.1:54324')
for (const url of [api, mail]) {
  assert.ok(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)
    && !url.username && !url.password && url.href === url.origin + '/', 'Local test URLs only')
}
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
assert.ok(key && (key.startsWith('sb_publishable_') ||
  JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon'), 'Public client key required')
function localFetch(input, init) {
  const url = new URL(input instanceof Request ? input.url : input)
  assert.ok([api.origin, mail.origin].includes(url.origin), 'External request blocked')
  return fetch(input, { ...init, redirect: 'error', signal: AbortSignal.timeout(8000) })
}
function client() {
  return createClient(api.origin, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'pkce', storageKey: randomUUID() },
    global: { fetch: localFetch },
  })
}

const inbox = mail.origin + '/api/v1'
const processed = []
async function code(email, subject) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const { messages } = await (await localFetch(inbox + '/messages')).json()
    const match = messages.find(m => !processed.includes(m.ID) && m.To.some(to => to.Address === email))
    if (!match) { await wait(200); continue }
    processed.push(match.ID)
    const msg = await (await localFetch(inbox + '/message/' + encodeURIComponent(match.ID))).json()
    assert.ok(msg.Subject.includes(subject) && msg.HTML.includes('일회용 인증 번호'), 'Check the Korean mail templates')
    const token = msg.HTML.match(/>([0-9]{8})</)?.[1]
    assert.ok(token, 'Expected an eight-digit one-time code')
    return token
  }
  throw new Error('Local mail not found')
}

function ok({ data, error }) {
  if (error) throw new Error('Local Supabase request failed (' + (error.code ?? error.status) + ')')
  return data
}
const member = client()
const second = client()
const email = 'pogeun-' + randomUUID() + '@example.test'
const secret = () => randomBytes(21).toString('base64url') + 'aA1!'
let password = secret()
let verified = false
const read = account => account.rpc('read_sleep_account').maybeSingle()
try {
  assert.ok((await read(second)).error, 'Anonymous read must be denied')
  const signup = ok(await member.auth.signUp({ email, password, options: {
    data: { account_notice: 'v1', over_14: true, agreed_at: new Date().toISOString() },
  }}))
  assert.ok(!signup.session, 'Enable email confirmations')
  const token = await code(email, '가입')
  ok(await member.auth.verifyOtp({ email, token, type: 'signup' }))
  verified = true
  assert.ok(!ok(await read(member)), 'Sign-up must not create a sleep account')
  const args = {
    p_revision: 0, p_logs: [], p_consent_version: 'v1',
    p_plan: { bedtime: 1735657200000, latency: 15, cycles: 5 },
  }
  const revision = ok(await member.rpc('save_sleep_account', args))
  assert.ok(Number.isInteger(revision) && revision > 0)
  ok(await second.auth.signInWithPassword({ email, password }))
  assert.equal(ok(await read(second)).revision, revision)
  const current = ok(await member.rpc('save_sleep_account', { ...args, p_revision: revision }))
  const stale = await second.rpc('erase_sleep_account', { p_revision: revision })
  assert.equal(stale.error?.code, '40001')
  ok(await member.rpc('erase_sleep_account', { p_revision: current }))
  assert.ok(!ok(await read(second)), 'Consent withdrawal must erase the snapshot')
  ok(await member.auth.signOut({ scope: 'local' }))
  ok(await member.auth.resetPasswordForEmail(email))
  const recovery = await code(email, '비밀번호')
  ok(await member.auth.verifyOtp({ email, token: recovery, type: 'recovery' }))
  const changed = secret()
  ok(await member.auth.updateUser({ password: changed }))
  password = changed
  ok(await member.auth.signOut({ scope: 'global' }))
  assert.ok((await read(second)).error, 'A revoked session must not be seen as an empty account')
} finally {
  try {
    if (verified) {
      ok(await member.auth.signInWithPassword({ email, password }))
      ok(await member.rpc('delete_pogeun_account'))
      assert.ok((await read(member)).error, 'Deleted accounts must not retain access')
    }
  } finally {
    if (processed.length) {
      const cleared = await localFetch(inbox + '/messages', {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ IDs: processed }),
      })
      assert.ok(cleared.ok, 'Could not clear test messages')
    }
  }
}
console.log('Local Supabase account, email, access, sync, recovery and deletion checks passed.')
