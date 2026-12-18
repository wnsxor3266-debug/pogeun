import { useState } from 'react'
import { Lightbulb, RefreshCw } from 'lucide-react'
import { SLEEP_TIPS, getTodayTip } from '../sleepTips'

export default function TodayTip({ placement = 'home' }: { placement?: 'home' | 'log' | 'reminder' }) {
  const [offset, setOffset] = useState(0)
  const index = SLEEP_TIPS.indexOf(getTodayTip()) + { home: 0, log: 10, reminder: 20 }[placement]
  return (
    <aside className={'daily-tip daily-tip--' + placement}>
      <Lightbulb size={22} aria-hidden />
      <strong>오늘의 수면 팁</strong>
      <span aria-live="polite">{SLEEP_TIPS[(index + offset) % SLEEP_TIPS.length]}</span>
      <button type="button" className="icon-control" aria-label="다른 수면 팁 보기" onClick={() => setOffset(o => o + 1)}>
        <RefreshCw size={17} />
      </button>
    </aside>
  )
}
