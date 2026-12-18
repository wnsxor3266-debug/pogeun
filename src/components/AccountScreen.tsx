import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, LoaderCircle, LockKeyhole,
  LogOut, Mail, MailCheck, MoonStar, ShieldCheck, Trash2, UserRound,
} from 'lucide-react'
import { useAccount } from '../account'
import Sheet from './Sheet'
import './AccountScreen.css'

const headings = {
  signIn: '로그인',
  signUp: '회원가입',
  verify: '가입 이메일을 확인해 주세요',
  resend: '인증 메일 다시 요청하기',
  forgot: '비밀번호 찾기',
  requested: '이메일을 확인해 주세요',
  recovery: '새 비밀번호 설정',
}

type GuestView = Exclude<keyof typeof headings, 'recovery'>
type Credentials = 'current-password' | 'new-password'

function PasswordField({ title, name = 'password', purpose, hint = false }: {
  title: string
  name?: string
  purpose: Credentials
  hint?: boolean
}) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  return (
    <div className="ac-field">
      <label htmlFor={id}>{title}</label>
      <div className="ac-entry">
        <LockKeyhole size={18} aria-hidden />
        <input
          id={id} name={name} required type={visible ? 'text' : 'password'}
          autoComplete={purpose} autoCapitalize="none" spellCheck={false}
          aria-describedby={hint ? id + '-hint' : undefined}
          minLength={purpose === 'new-password' ? 10 : undefined}
        />
        <button type="button" className="ac-eye" aria-controls={id}
          aria-label={title + (visible ? ' 숨기기' : ' 보기')} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}
        </button>
      </div>
      {hint && <p className="ac-hint" id={id + '-hint'}>10자 이상으로 만들어 주세요. 한글만 쓰면 최대 24자예요.</p>}
    </div>
  )
}

function SubmitButton({ pending, children, danger = false }: {
  pending: boolean
  children: ReactNode
  danger?: boolean
}) {
  return (
    <button className={danger ? 'ac-delete' : 'gold-action'} type="submit" disabled={pending}>
      {pending ? <><LoaderCircle size={18} className="ac-spin" aria-hidden />처리 중…</> : children}
    </button>
  )
}

export default function AccountScreen({ children }: { children: ReactNode }) {
  const {
    configured, loading, user, recovery, signUp, signIn, resend, requestReset, changePassword,
    signOut, deleteAccount, verifyCode,
  } = useAccount()
  const [guestView, setGuestView] = useState<GuestView>('signIn')
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [deletingFor, setDeletingFor] = useState<string | null>(null)
  const deleting = Boolean(user && deletingFor === user.id)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const view = recovery ? 'recovery' : guestView
  const member = Boolean(user && !recovery)
  const newPassword = view === 'signUp' || view === 'recovery'
  const mailNotice = view === 'verify' || view === 'requested'

  // Do not carry credentials, email or a deletion dialog to another account.
  useLayoutEffect(() => {
    if (!user?.id) return
    setDeletingFor(null)
    setEmail('')
    setGuestView('signIn')
    setError('')
    setMessage('')
  }, [user?.id])

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [view, loading, configured, member])

  function show(next: GuestView, notice = '') {
    setGuestView(next)
    setError('')
    setMessage(notice)
  }

  async function run(action: () => Promise<void>, done: () => void) {
    if (pending) return
    setPending(true)
    setError('')
    setMessage('')
    try {
      await action()
      done()
    } catch (reason) {
      // 계정 모듈에서 사용자용으로 변환한 안내만 사용해요.
      setError(reason instanceof Error && /[가-힣]/.test(reason.message)
        ? reason.message
        : '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.')
    } finally {
      setPending(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const address = String(fields.get('email') ?? '').trim()
    const password = String(fields.get('password') ?? '')
    setError('')
    setMessage('')
    if (newPassword) {
      if ([...password].length < 10 || new TextEncoder().encode(password).length > 72) {
        setError('비밀번호는 10자 이상, UTF-8 기준 72바이트 이하로 입력해 주세요.')
        return
      }
      if (password !== fields.get('confirmPassword')) {
        setError('비밀번호가 서로 달라요. 두 입력란을 확인해 주세요.')
        return
      }
    }
    if (view === 'recovery') {
      void run(() => changePassword(password), () => show('signIn', '새 비밀번호를 설정했어요.'))
      return
    }

    setEmail(address)
    if (view === 'signUp') {
      if (!fields.has('age') || !fields.has('privacy')) {
        setError('회원가입에 필요한 내용을 확인해 주세요.')
        return
      }
      void run(() => signUp(address, password), () => show('verify'))
    } else if (view === 'signIn') {
      void run(() => signIn(address, password), () => setEmail(''))
    } else if (view === 'resend') {
      void run(() => resend(address), () => show('verify'))
    } else if (view === 'forgot') {
      void run(() => requestReset(address), () => show('requested'))
    }
  }

  function leave(notice: string) {
    setEmail('')
    setDeletingFor(null)
    show('signIn', notice)
  }

  function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    if (!fields.has('acknowledge')) return
    const password = String(fields.get('password') ?? '')
    void run(() => deleteAccount(password), () => leave('회원 탈퇴가 완료됐어요. 기기의 게스트 기록은 남아 있어요.'))
  }

  function closeDeletion() {
    if (pending) return
    setDeletingFor(null)
    setError('')
  }

  const feedback = (
    <>
      {error && <p className="ac-error" role="alert">{error}</p>}
      {message && <p className="ac-status" role="status"><CheckCircle2 size={18} aria-hidden />{message}</p>}
    </>
  )

  if (!configured || loading) {
    return (
      <section className="ac-page">
        <div className="ac-panel ac-intro">
          <MoonStar className="ac-mark" size={28} aria-hidden />
          <h1 ref={headingRef} tabIndex={-1}>포근 계정</h1>
          {!configured ? (
            <>
              <p>현재 이 환경에서는 로그인과 회원가입을 이용할 수 없어요. 게스트로 수면 계획을 세우고 이 브라우저에 기록을 남길 수 있어요.</p>
              <a className="gold-action" href="#home">게스트로 계속하기 <ArrowRight size={18} aria-hidden /></a>
            </>
          ) : <p role="status">로그인 상태를 확인하고 있어요.</p>}
        </div>
      </section>
    )
  }

  if (user && member) {
    return (
      <section className="ac-page ac-member">
        <div className="ac-profile">
          <span className="ac-symbol"><UserRound size={25} aria-hidden /></span>
          <div>
            <h1 ref={headingRef} tabIndex={-1}>내 계정</h1>
            {user.email && <p>{user.email}</p>}
          </div>
          <button className="ac-logout" type="button" disabled={pending}
            onClick={() => run(signOut, () => leave('로그아웃했어요. 게스트로 계속 이용할 수 있어요.'))}>
            <LogOut size={17} aria-hidden /> 로그아웃
          </button>
        </div>
        {!deleting && feedback}
        {children}
        <div className="ac-settings">
          <p>로그아웃하면 게스트로 돌아가요. 이 기기에 저장한 게스트 기록은 회원 기록과 따로 유지돼요.</p>
          <button type="button" disabled={pending} className="ac-link ac-danger-link"
            onClick={() => { setError(''); setMessage(''); setDeletingFor(user.id) }}>
            <Trash2 size={16} aria-hidden /> 회원 탈퇴
          </button>
        </div>
        {deleting && (
          <Sheet title="회원 탈퇴" onClose={closeDeletion}>
            <form className="ac-form" onSubmit={remove} aria-busy={pending}>
              <p className="sheet-note">계정과 서버의 회원 기록을 삭제해요. 파일이 필요하면 먼저 수면 기록에서 내려받아 주세요. 이 기기의 게스트 기록은 남아요.</p>
              {user.email && <input type="hidden" name="email" autoComplete="username" value={user.email} />}
              <PasswordField title="현재 비밀번호" purpose="current-password" />
              <label className="ac-check">
                <input type="checkbox" name="acknowledge" required />
                <span>탈퇴하면 계정과 회원 기록을 복구할 수 없다는 점을 확인했어요.</span>
              </label>
              {feedback}
              <SubmitButton pending={pending} danger>계정과 회원 기록 삭제</SubmitButton>
              <button className="quiet-action" type="button" disabled={pending} onClick={closeDeletion}>취소</button>
            </form>
          </Sheet>
        )}
      </section>
    )
  }

  return (
    <section className="ac-page">
      <div className="ac-panel">
        <div className="ac-intro">
          {mailNotice ? <MailCheck className="ac-mark" size={30} aria-hidden />
            : view === 'forgot' || view === 'recovery' ? <KeyRound className="ac-mark" size={28} aria-hidden />
            : <MoonStar className="ac-mark" size={29} aria-hidden />}
          <h1 ref={headingRef} tabIndex={-1}>{headings[view]}</h1>
          {view === 'signIn' && <p>포근 계정으로 내 수면 기록을 이어가세요.</p>}
          {view === 'signUp' && <p>수면 기록 동기화는 가입 후 따로 선택할 수 있어요.</p>}
          {view === 'forgot' && <p>가입한 이메일을 입력하면 비밀번호 재설정 링크를 요청할 수 있어요.</p>}
          {view === 'resend' && <p>가입할 때 사용한 이메일을 입력해 주세요.</p>}
          {view === 'recovery' && <p>새로 사용할 비밀번호를 두 번 입력해 주세요.</p>}
        </div>
        {mailNotice ? (
          <form className="ac-form" aria-busy={pending} onSubmit={event => {
            event.preventDefault()
            const token = String(new FormData(event.currentTarget).get('token') ?? '').trim()
            void run(() => verifyCode(email, token, view === 'verify' ? 'signup' : 'recovery'), () => setEmail(''))
          }}>
            <p className="ac-mail">
              <strong>{email}</strong>
              {view === 'verify'
                ? '가입 인증 메일이 오면 이 화면에 번호를 입력하거나 이 브라우저에서 메일 속 버튼을 눌러 주세요.'
                : '가입된 주소라면 재설정 메일을 받을 수 있어요. 아래에 번호를 입력하거나 이 브라우저에서 메일 속 버튼을 눌러 주세요.'}
            </p>
            <div className="ac-field">
              <label htmlFor="ac-token">일회용 인증 번호</label>
              <div className="ac-entry">
                <KeyRound size={18} aria-hidden />
                <input id="ac-token" name="token" inputMode="numeric" autoComplete="one-time-code"
                  pattern="[0-9]{6,10}" required maxLength={10} placeholder="메일에 있는 숫자" />
              </div>
            </div>
            {feedback}
            <SubmitButton pending={pending}>인증 번호 확인</SubmitButton>
            <p className="ac-hint">메일이 보이지 않으면 스팸함도 확인해 주세요. 인증 번호와 링크는 누구에게도 알려 주지 마세요.</p>
            <button type="button" className="quiet-action" disabled={pending}
              onClick={() => show(view === 'verify' ? 'resend' : 'forgot')}>
              {view === 'verify' ? '인증 메일 다시 요청하기' : '재설정 메일 다시 요청하기'}
            </button>
            <button type="button" className="ac-link" disabled={pending} onClick={() => show('signIn')}>로그인으로 돌아가기</button>
          </form>
        ) : (
          <form key={view === 'recovery' ? user?.sessionId : view} className="ac-form" onSubmit={submit} aria-busy={pending}>
            {view !== 'recovery' ? (
              <div className="ac-field">
                <label htmlFor="ac-email">이메일</label>
                <div className="ac-entry">
                  <Mail size={18} aria-hidden />
                  <input
                    id="ac-email" name="email" type="email" autoComplete="username" required
                    autoCapitalize="none" spellCheck={false} maxLength={254}
                    placeholder="your@email.com" value={email} onChange={event => setEmail(event.target.value)}
                  />
                </div>
              </div>
            ) : user?.email && <input type="hidden" name="email" autoComplete="username" value={user.email} />}
            {view === 'signIn' && <PasswordField title="비밀번호" purpose="current-password" />}
            {newPassword && (
              <>
                <PasswordField title={view === 'recovery' ? '새 비밀번호' : '비밀번호'} purpose="new-password" hint />
                <PasswordField title="비밀번호 확인" name="confirmPassword" purpose="new-password" />
              </>
            )}
            {view === 'signUp' && (
              <div className="ac-agreement">
                <p>가입과 인증을 위해 이메일, 계정 식별자, 인증 정보와 연령 확인·동의 내역을 탈퇴 시까지 보관해요. 동의하지 않아도 게스트로 이용할 수 있어요.</p>
                <div className="ac-docs">
                  <a href="#privacy" target="_blank" rel="noopener noreferrer">개인정보 처리방침 (새 창)</a>
                  <a href="#terms" target="_blank" rel="noopener noreferrer">이용 안내 (새 창)</a>
                </div>
                <label className="ac-check"><input type="checkbox" name="age" required /><span>만 14세 이상이에요. (필수)</span></label>
                <label className="ac-check"><input type="checkbox" name="privacy" required /><span>계정용 개인정보 수집·이용에 동의해요. (필수)</span></label>
              </div>
            )}
            {feedback}
            <SubmitButton pending={pending}>
              {view === 'forgot' ? '재설정 메일 요청하기' : view === 'recovery' ? '비밀번호 변경하기' : headings[view]}
            </SubmitButton>
          </form>
        )}
        {view === 'signIn' && (
          <div className="ac-links">
            <button className="ac-link" type="button" disabled={pending} onClick={() => show('forgot')}>비밀번호 찾기</button>
            <button className="ac-link" type="button" disabled={pending} onClick={() => show('resend')}>인증 메일 다시 요청</button>
          </div>
        )}
        {!mailNotice && (
          <div className="ac-switch">
            {view === 'signIn' ? (
              <>
                처음 오셨나요?
                <button type="button" className="ac-link" disabled={pending} onClick={() => show('signUp')}>회원가입 <ArrowRight size={16} aria-hidden /></button>
              </>
            ) : (
              <button type="button" className="ac-link" disabled={pending}
                onClick={() => recovery ? run(signOut, () => leave('비밀번호 변경을 취소했어요.')) : show('signIn')}>
                <ArrowLeft size={16} aria-hidden /> {recovery ? '취소하고 로그아웃' : '로그인으로 돌아가기'}
              </button>
            )}
          </div>
        )}
      </div>
      {!recovery && <a className="ac-guest" href="#home"><ShieldCheck size={17} aria-hidden />게스트로 계속하기</a>}
    </section>
  )
}
