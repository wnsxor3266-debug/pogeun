import './App.css'
import { lazy, Suspense, useEffect, useState } from 'react'
import { UserRound, X } from 'lucide-react'
import CloudLogo from './components/CloudLogo'
import SleepCycleCalculator from './components/SleepCycleCalculator'
import SleepLog from './components/SleepLog'
import StoreScreen from './components/StoreScreen'
import MoreScreen from './components/MoreScreen'
import BedtimeReminder from './components/BedtimeReminder'
import TabBar, { type Page } from './components/TabBar'
import SyncSettings, { LoadStatus } from './components/SyncSettings'
import { useAccount } from './account'
import { useSleepStore } from './useSleepStore'
import { calculateStreak } from './sleepLog'
import { trackCustom, trackPageView } from './metaPixel'
import './shell.css'

const NightLab = lazy(() => import('./components/NightLab'))
const BrandShop = lazy(() => import('./components/BrandShop'))
const PlusBeta = lazy(() => import('./components/PlusBeta'))
const SleepAgeTest = lazy(() => import('./components/SleepAgeTest'))
const TermsScreen = lazy(() => import('./components/TermsScreen'))
const PrivacyScreen = lazy(() => import('./components/PrivacyScreen'))
const AccountScreen = lazy(() => import('./components/AccountScreen'))

const titles: Record<Page, string> = {
  home: '수면 계산기', account: '내 계정', log: '수면 기록', store: '스토어',
  'sleep-test': '수면 나이 테스트', guide: '수면 가이드', privacy: '개인정보 처리방침', terms: '서비스 이용 안내',
}

const currentPage = (): Page => {
  const name = location.hash.slice(1)
  return Object.hasOwn(titles, name) ? name as Page : 'home'
}

function App() {
  const [page, setPage] = useState(currentPage)
  const account = useAccount()
  const store = useSleepStore()
  const streak = calculateStreak(store.logs)
  const dataPage = page === 'home' || page === 'log'
  const storeKey = (store.owner ?? 'guest') + (store.synced ? '-cloud' : '-local')

  const [updateAvailable, setUpdateAvailable] = useState(false)

  useEffect(() => {
    const worker = navigator.serviceWorker
    const hadController = Boolean(worker?.controller)
    function onUpdate() { if (hadController) setUpdateAvailable(true) }
    function onInstalled() { trackCustom('InstallPWA') }
    function onPage() {
      const next = currentPage()
      if (next === 'home' || next === 'store') trackPageView()
      setPage(next)
    }
    worker?.addEventListener('controllerchange', onUpdate)
    window.addEventListener('appinstalled', onInstalled)
    window.addEventListener('hashchange', onPage)
    return () => {
      worker?.removeEventListener('controllerchange', onUpdate)
      window.removeEventListener('appinstalled', onInstalled)
      window.removeEventListener('hashchange', onPage)
    }
  }, [])

  useEffect(() => {
    document.title = page === 'home' ? '포근 - 렘수면 계산기 | 오늘 밤의 수면 계획' : titles[page] + ' | 포근'
    window.scrollTo(0, 0)
  }, [page])

  const subpage = page === 'sleep-test' || page === 'privacy' || page === 'terms' || page === 'guide'
  return (
    <div className={'app site site--' + page}>
      <header className="site-header">
        <div className="site-width site-toolbar">
          <a href="#home" className="brand" aria-label="포근 홈" onClick={() => window.scrollTo(0, 0)}>
            <CloudLogo size={41} />포근
          </a>
          <TabBar active={page} logStreak={streak} />
          <div className="toolbar-actions">
            <BedtimeReminder />
            {account.configured && <a className="account-link" href="#account" aria-current={page === 'account' ? 'page' : undefined}
              aria-label={account.user ? '내 계정' : '로그인'}>
              <UserRound size={18} /><span>{account.user ? '내 계정' : '로그인'}</span>
            </a>}
          </div>
        </div>
      </header>
      <main className={'site-width main-view main-view--' + page}>
        <Suspense fallback={<p role="status" className="sync-alert">화면을 불러오고 있어요.</p>}>
          {subpage && <div className="subpage-header">
            <h1>{titles[page]}</h1><a className="icon-control" href="#home" aria-label="닫고 홈으로"><X size={23} /></a>
          </div>}
          {dataPage && <LoadStatus store={store} />}
          {store.ready && !store.issue && page === 'home' && <SleepCycleCalculator key={storeKey} store={store} />}
          {store.ready && !store.issue && page === 'log' && <SleepLog key={storeKey} store={store} />}
          {store.ready && !store.issue && page === 'log' && <NightLab key={'report-'+storeKey} store={store} />}
          {page === 'account' && <>
            {account.callbackError && <p role="alert" className="sync-alert">{account.callbackError}</p>}
            <AccountScreen><SyncSettings key={account.user?.id} store={store} />{account.user && <PlusBeta key={account.user.id} owner={account.user.id}/>}</AccountScreen>
          </>}
          {page === 'sleep-test' && <SleepAgeTest />}
          {page === 'store' && <><StoreScreen /><BrandShop /></>}
          {page === 'guide' && <MoreScreen onOpenSleepTest={() => { location.hash = 'sleep-test' }}
            onOpenPrivacy={() => { location.hash = 'privacy' }} />}
          {page === 'privacy' && <PrivacyScreen />}
          {page === 'terms' && <TermsScreen />}
        </Suspense>
      </main>
      <footer className="site-width site-footer">
        <span>© 포근</span><a href="#guide">수면 가이드</a><a href="#terms">이용 안내</a><a href="#privacy">개인정보 처리방침</a>
      </footer>
      {updateAvailable && <button type="button" className="toast toast--update" onClick={() => location.reload()}>
        새 버전이 있어요 · 눌러서 새로고침
      </button>}
    </div>
  )
}

export default App
