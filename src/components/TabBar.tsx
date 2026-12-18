import { ChartNoAxesColumn, MoonStar, ShoppingBag, Sparkles } from 'lucide-react'

const TABS = [
  { id: 'home', label: '수면 계산기', Icon: MoonStar },
  { id: 'log', label: '수면 기록', Icon: ChartNoAxesColumn },
  { id: 'sleep-test', label: '수면 나이 테스트', Icon: Sparkles },
  { id: 'store', label: '스토어', Icon: ShoppingBag },
] as const

export type Page = typeof TABS[number]['id'] | 'guide' | 'privacy' | 'terms' | 'account'

export default function TabBar({ active, logStreak }: { active: Page; logStreak: number }) {
  return (
    <nav className="site-nav" aria-label="주요 메뉴">
      {TABS.map(({ id, label, Icon }) => (
        <a key={id} href={'#' + id} aria-current={active === id ? 'page' : undefined}>
          <Icon size={21} aria-hidden />
          {label}
          {id === 'log' && logStreak > 0 && <span className="streak" aria-label={logStreak + '일 연속'}>{logStreak}</span>}
        </a>
      ))}
    </nav>
  )
}
