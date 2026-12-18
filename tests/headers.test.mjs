import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'vite'
import { clientSettings, pagesHeaders } from '../build/headers.ts'

const pages = { CF_PAGES: '1' }
const ref = 'abcdefghij0123456789'
const origin = 'https://' + ref + '.supabase.co'
const publicKey = 'sb_publishable_abcdefgh12345678'
const env = (url, key = publicKey) => ({
  VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key,
})

function jwt(role, ref) {
  const encode = obj => Buffer.from(JSON.stringify(obj)).toString('base64url')
  return [encode({ alg: 'HS256' }), encode({ role, ref }), 'fake-signature'].join('.')
}

test('guest build needs no API and partially configured builds fail', () => {
  assert.deepEqual(clientSettings({}, pages), { endpoint: '', key: '' })
  assert.deepEqual(clientSettings(env(' ', ''), pages), { endpoint: '', key: '' })
  assert.throws(() => clientSettings(env(origin, ''), pages))
  assert.throws(() => clientSettings(env('', publicKey), pages))
  assert.match(pagesHeaders(''), /connect-src 'self'\n/)
  assert.doesNotMatch(pagesHeaders(''), /supabase|localhost|127\.0\.0\.1/)
})

test('only the explicit loopback and review addresses work outside Pages', () => {
  for (const url of ['http://127.0.0.1:51596', 'http://localhost:54321',
    'https://abcdef0123--3000--preview.chatgpt.site']) {
    const settings = env(url, jwt('anon'))
    assert.equal(clientSettings(settings, {}).endpoint, url)
    for (const host of [pages, { CF_PAGES_BRANCH: 'main' }, { CF_PAGES_URL: 'https://example.pages.dev' }]) {
      assert.throws(() => clientSettings(settings, host))
    }
  }
})

test('invalid origins and secret or unrelated keys cannot enter the browser build', () => {
  for (const url of [
    'http://' + ref + '.supabase.co', 'https://localhost:54321', 'http://localhost:65536',
    'https://elsewhere.test', origin + '.invalid', origin + ':444', origin + '?query=1',
    origin + '/api', origin + '#debug', origin + '/foo/..', 'https://user:pass@' + ref + '.supabase.co',
    origin + '\n  Bad-Header: test', 'https://r--3000--preview.chatgpt.site.invalid',
  ]) assert.throws(() => clientSettings(env(url), {}))

  for (const key of ['sb_secret_not_public', 'sb_publishable_', 'not-a-key',
    jwt('service_role', ref), jwt('authenticated', ref), jwt('anon', 'otherproject'), jwt('anon')]) {
    assert.throws(() => clientSettings(env(origin, key), pages), error => !error.message.includes(key))
  }
  assert.equal(clientSettings(env(origin, jwt('anon', ref)), pages).endpoint, origin)
})

test('Pages headers scope browser features and cover the app assets and downloads', () => {
  const { endpoint } = clientSettings(env(' ' + origin + '/ '), pages)
  const contents = pagesHeaders(endpoint)
  assert.ok(contents.startsWith('/*\n  Content-Security-Policy: '))
  for (const rule of [
    "default-src 'none'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
    "script-src 'self';", "img-src 'self' data: blob: https://thumbnail.coupangcdn.com;",
    "font-src 'self' data:;", "worker-src 'self';", "manifest-src 'self';", "connect-src 'self' " + origin + '\n',
    'Referrer-Policy: no-referrer', 'X-Content-Type-Options: nosniff', 'X-Frame-Options: DENY',
    'Permissions-Policy: camera=(), microphone=(), geolocation=()', '/sw.js\n  Cache-Control: no-cache',
  ]) assert.ok(contents.includes(rule), rule)
  assert.doesNotMatch(contents, /unsafe-eval|unsafe-inline|\*\.supabase|sb_publishable_|sb_secret_/)
  assert.ok(contents.split('\n').every(line => line.length < 2000))
})

test('Vite emits _headers alongside the app and exposes only the validated client settings', async () => {
  // This test exercises the production plugin in memory with synthetic inputs.
  const values = { ...pages, ...env(origin), VITE_SUPABASE_SERVICE_ROLE_KEY: 'test-private-do-not-bundle' }
  const old = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]))
  try {
    Object.assign(process.env, values)
    const { output } = await build({
      publicDir: false, logLevel: 'silent', build: { write: false },
    })
    const headers = output.find(file => file.fileName === '_headers')
    assert.equal(headers?.source, pagesHeaders(origin))
    const code = output.filter(file => file.type === 'chunk').map(file => file.code).join('')
    assert.ok(code.includes(origin) && code.includes(publicKey))
    assert.ok(!code.includes(values.VITE_SUPABASE_SERVICE_ROLE_KEY))
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})
