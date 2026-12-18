type BuildEnv = Record<string, string | undefined>

const projectUrl = /^https:\/\/([a-z0-9][a-z0-9-]{0,61}[a-z0-9])\.supabase\.co\/?$/
const localUrl = /^http:\/\/(?:127\.0\.0\.1|localhost)(?::[1-9][0-9]{0,4})?\/?$/
const reviewUrl = /^https:\/\/[a-z0-9-]+--3000--preview\.chatgpt\.site\/?$/

function isPublicKey(key: string, project: string | undefined) {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true
  // Only the legacy anon JWT can be public. This is a build guard, not
  // signature verification. Auth and PostgREST validate the actual token.
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key)) return false
  try {
    const [header, claims] = key.split('.').map(part => Buffer.from(part, 'base64url').toString())
    const payload = JSON.parse(claims)
    return JSON.parse(header).alg === 'HS256' && payload.role === 'anon' &&
      (!project || payload.ref === project)
  } catch {
    return false
  }
}

export function clientSettings(env: BuildEnv, host: BuildEnv) {
  const endpoint = env.VITE_SUPABASE_URL?.trim() ?? ''
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''
  if (!endpoint && !key) return { endpoint: '', key: '' }
  if (!endpoint || !key) throw new Error('Supabase URL과 공개 키를 함께 설정해 주세요.')

  // Use the Cloudflare environment rather than Vite mode. Local test builds
  // also run in production mode, and Pages can override --mode.
  const pages = host.CF_PAGES !== undefined || Boolean(host.CF_PAGES_URL || host.CF_PAGES_BRANCH)
  const project = projectUrl.exec(endpoint)?.[1]
  const allowedTestUrl = !pages && (localUrl.test(endpoint) || reviewUrl.test(endpoint))
  if ((!project && !allowedTestUrl) || !URL.canParse(endpoint)) {
    throw new Error('Supabase 프로젝트의 HTTPS 주소를 확인해 주세요.')
  }
  if (!isPublicKey(key, project)) {
    throw new Error('브라우저에는 해당 Supabase 프로젝트의 공개 키만 사용할 수 있어요.')
  }
  return { endpoint: new URL(endpoint).origin, key }
}

export function pagesHeaders(endpoint: string) {
  // Only the exact configured API origin is allowed. The current app uses
  // HTTPS for Auth and RPC calls and does not subscribe to realtime sockets.
  const policy = [
    "default-src 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data: blob: https://thumbnail.coupangcdn.com",
    "font-src 'self' data:",
    "manifest-src 'self'",
    "worker-src 'self'",
    ["connect-src 'self'", endpoint].filter(Boolean).join(' '),
  ].join('; ')

  return [
    '/*',
    '  Content-Security-Policy: ' + policy,
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: no-referrer',
    '  X-Frame-Options: DENY',
    '  Cross-Origin-Opener-Policy: same-origin',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    '',
    '/sw.js',
    '  Cache-Control: no-cache',
    '',
  ].join('\n')
}
