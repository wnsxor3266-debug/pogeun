import './App.css'
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import CloudLogo from './components/CloudLogo'
import SleepCycleCalculator from './components/SleepCycleCalculator'
import SleepAgeTest from './components/SleepAgeTest'
import SleepLog from './components/SleepLog'
import StoreScreen from './components/StoreScreen'
import MoreScreen from './components/MoreScreen'
import PrivacyScreen from './components/PrivacyScreen'
import BedtimeReminder from './components/BedtimeReminder'
import TabBar, { type Page } from './components/TabBar'
import { calculateStreak, loadSleepLogs } from './sleepLog'
import { trackCustom, trackPageView } from './metaPixel'
import './shell.css'

const titles: Record<Page, string> = {
  home: '수면 계산기', log: '수면 기록', store: '스토어',
  'sleep-test': '수면 나이 테스트', guide: '수면 가이드', privacy: '개인정보 처리방침',
}

const currentPage = (): Page => {
  const name = location.hash.slice(1)
  return Object.hasOwn(titles, name) ? name as Page : 'home'
}
const getStreak = () => calculateStreak(loadSleepLogs())

function App() {
  const [page, setPage] = useState(currentPage)
  const [streak, setStreak] = useState(getStreak)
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
      setStreak(getStreak())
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

  const subpage = page === 'sleep-test' || page === 'privacy' || page === 'guide'
  return (
    <div className={'app site site--' + page}>
      <header className="site-header">
        <div className="site-width site-toolbar">
          <a href="#home" className="brand" aria-label="포근 홈" onClick={() => window.scrollTo(0, 0)}>
            <CloudLogo size={41} />포근
          </a>
          <TabBar active={page} logStreak={streak} />
          <BedtimeReminder />
        </div>
      </header>
      <main className={'site-width main-view main-view--' + page}>
        {subpage && <div className="subpage-header">
          <h1>{titles[page]}</h1><a className="icon-control" href="#home" aria-label="닫고 홈으로"><X size={23} /></a>
        </div>}
        {page === 'home' && <SleepCycleCalculator />}
        {page === 'log' && <SleepLog onChange={() => setStreak(getStreak())} />}
        {page === 'sleep-test' && <SleepAgeTest />}
        {page === 'store' && <StoreScreen />}
        {page === 'guide' && <MoreScreen onOpenSleepTest={() => { location.hash = 'sleep-test' }}
          onOpenPrivacy={() => { location.hash = 'privacy' }} />}
        {page === 'privacy' && <PrivacyScreen />}
      </main>
      <footer className="site-width site-footer">
        <span>© 포근</span><a href="#guide">수면 가이드</a><a href="#privacy">개인정보 처리방침</a>
      </footer>
      {updateAvailable && <button type="button" className="toast toast--update" onClick={() => location.reload()}>
        새 버전이 있어요 · 눌러서 새로고침
      </button>}
    </div>
  )
}

export default App
