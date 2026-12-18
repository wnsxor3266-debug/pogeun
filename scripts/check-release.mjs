// Inspect the public Auth settings and anonymous access to the read-only RPC.
// No sign-up, mail delivery, privileged key or database writes.
import { loadEnv } from 'vite'
import { clientSettings } from '../build/headers.ts'

async function verify() {
  const local = process.argv.includes('--local')
  const env = loadEnv(local ? 'development' : 'production', process.cwd(), 'VITE_')
  const { endpoint, key } = clientSettings(env, local ? {} : { CF_PAGES: '1' })
  if (!endpoint) throw new Error('회원용 URL과 공개 키가 없습니다. 현재 설정은 게스트 전용입니다.')
  if (local && !['localhost', '127.0.0.1'].includes(new URL(endpoint).hostname)) {
    throw new Error('--local은 로컬 테스트 DB에서만 사용할 수 있습니다.')
  }
  async function get(path) {
    try {
      return await fetch(endpoint + path, {
        method: 'GET', redirect: 'error', signal: AbortSignal.timeout(12000),
        headers: { apikey: key, Accept: 'application/json' },
      })
    } catch {
      throw new Error('프로젝트 응답을 확인하지 못했습니다. 연결과 주소를 확인하세요.')
    }
  }
  const auth = await get('/auth/v1/settings')
  if (!auth.ok) throw new Error('인증 서비스가 요청을 거절했습니다. 프로젝트와 공개 키를 확인하세요.')
  const settings = await auth.json().catch(() => null)
  if (settings?.external?.email !== true || settings.disable_signup !== false) {
    throw new Error('이메일 회원가입이 활성화되어 있는지 확인하세요.')
  }
  if (settings.mailer_autoconfirm !== false || settings.external.anonymous_users !== false) {
    throw new Error('이메일 확인 활성화 및 익명 로그인 비활성화 여부를 확인하세요.')
  }
  const rpc = await get('/rest/v1/rpc/read_sleep_account')
  if (rpc.ok) {
    await rpc.body?.cancel()
    throw new Error('비로그인 요청이 거부되지 않았습니다. 읽기 권한을 점검하세요.')
  }
  const error = await rpc.json().catch(() => null)
  if (![401, 403].includes(rpc.status) || error?.code !== '42501') {
    throw new Error('회원 기록 조회 함수의 접근 제한을 확인할 수 없습니다. 스키마와 Data API 설정을 점검하세요.')
  }
  console.log((local ? '로컬' : '호스팅') + ' 이메일 가입·이메일 확인·익명 로그인 차단·비회원 기록 접근 차단 확인')
  console.log('실제 메일 수신, 계정 간 격리, 발신 도메인과 개인정보 안내는 별도로 확인하세요.')
}

verify().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
