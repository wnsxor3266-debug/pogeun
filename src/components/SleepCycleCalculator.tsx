import { useEffect, useMemo, useState } from 'react'
import {
  BedDouble, Bookmark, BookmarkCheck, CalendarDays, Check, ChevronDown,
  CircleHelp, Clock3, MoonStar, Pencil, Sunrise, Trash2,
} from 'lucide-react'
import ContextProductRecommend from './ContextProductRecommend'
import { Dial, Horizon } from './PlanArtwork'
import Sheet from './Sheet'
import TodayTip from './TodayTip'
import { calculateOptions, type CalcMode, type PlanOption } from '../remSleep'
import type { SleepStore } from '../useSleepStore'
import { dayName, planAvailable, timeString } from '../sleepPlan'
import { formatClockTime, getTodayDate, localDateKey } from '../sleepLog'
import { formatDuration } from '../sleepAge'
import { PRODUCTS } from '../products'
import { trackCustom } from '../metaPixel'
import './SleepCycleCalculator.css'

const MODES = [
  { id: 'now', label: '지금 잘래요' },
  { id: 'bed', label: '취침 시간' },
  { id: 'wake', label: '기상 시간' },
] as const
const PRIORITY = [5, 6, 4, 3]
const dateFormat = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' })
const saveError = '저장하지 못했어요. 연결 및 저장 권한을 확인하고 다시 시도해 주세요.'

function useCurrentMinute() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: number
    function sync() {
      window.clearTimeout(timer)
      const date = new Date()
      setNow(date)
      timer = window.setTimeout(sync, 60000 - date.getTime() % 60000)
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
  return now
}

function TimeEditor({ mode, time, onApply, onClose }: {
  mode: CalcMode
  time: string
  onApply: (time: string) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState(time)
  const valid = /^([01]\d|2[0-3]):[0-5]\d$/.test(draft)
  const label = mode === 'wake' ? '기상 시간' : '취침 시간'
  function adjust(delta: number) {
    const [hours, minutes] = draft.split(':').map(Number)
    setDraft(timeString(new Date(2000, 0, 1, hours, minutes + delta)))
  }
  return <Sheet title={label + ' 정하기'} onClose={onClose}>
    <label className="time-field">{mode === 'wake' ? '일어날 시각' : '누울 시각'}
      <input type="time" value={draft} onChange={e => setDraft(e.target.value)} />
    </label>
    <div className="time-steps">
      {[-15, 15].map(step => <button key={step} className="quiet-action" disabled={!valid}
        onClick={() => adjust(step)}>{step > 0 ? '+15분' : '−15분'}</button>)}
    </div>
    <p className="sheet-note">오늘 이미 지난 시각을 고르면 내일로 계산해요.</p>
    <button className="gold-action" disabled={!valid} onClick={() => onApply(draft)}>적용하기</button>
  </Sheet>
}

function PlanSheet({ plan, onClose, onRemove, justSaved, store }: {
  store: SleepStore
  plan: PlanOption
  onClose: () => void
  onRemove: () => Promise<boolean>
  justSaved: boolean
}) {
  const [error, setError] = useState(false)
  const ready = plan.wake <= new Date() && localDateKey(plan.wake) === getTodayDate()
  const times = [
    { icon: BedDouble, label: '잠자리에 들기', date: plan.bedtime },
    { icon: MoonStar, label: '잠들 시각 (예상)', date: plan.onset },
    { icon: Sunrise, label: '일어나기', date: plan.wake },
  ]
  return <Sheet title={justSaved ? '수면 계획을 저장했어요' : '저장한 계획'} onClose={onClose}>
    <p className="plan-overview">예상 수면 {formatDuration(plan.durationMinutes)} · {plan.cycles}주기</p>
    <ol className="plan-timeline">
      {times.map(({ icon: Icon, label, date }) => <li key={label}>
        <span><Icon size={18} aria-hidden />{label}</span>
        <time dateTime={date.toISOString()}>
          <small>{date.getMonth() + 1}월 {date.getDate()}일</small> {formatClockTime(timeString(date))}
        </time>
      </li>)}
    </ol>
    <p className="sheet-note">{store.synced ? '내 계정' : '이 브라우저'}에 최근 계획 한 개만 저장돼요. <strong>기상 알람은 휴대폰 시계에서 따로 설정해 주세요.</strong></p>
    {error && <p role="alert">계획을 삭제하지 못했어요. 연결과 저장 권한을 확인해 주세요.</p>}
    {ready ? <a href="#log" className="gold-action">실제 수면 기록하기</a>
      : <button className="gold-action" onClick={onClose}>확인</button>}
    {!justSaved && <button className="quiet-action" disabled={store.pending} onClick={async () => setError(!await onRemove())}><Trash2 size={16} />계획 삭제</button>}
  </Sheet>
}

function Choice({ option, now, reverse, active, pending, onSelect }: {
  option: PlanOption
  now: Date
  reverse: boolean
  active: boolean
  pending: boolean
  onSelect: () => void
}) {
  const date = reverse ? option.bedtime : option.wake
  const [period, clock] = formatClockTime(timeString(date)).split(' ')
  const enabled = planAvailable(option, now)
  return <button type="button" className={'choice choice--' + option.cycles} onClick={onSelect}
    aria-pressed={active} disabled={pending || !enabled}>
    <Horizon cycles={option.cycles} night={date.getHours() < 6 || date.getHours() >= 19} />
    <span className="choice-check" aria-hidden>{active && <Check size={14} strokeWidth={3} />}</span>
    <span className="choice-day">
      {enabled ? dayName(date, now) : '지난 시각'}
      {enabled && option.recommended && <span>추천</span>}
    </span>
    <span className="choice-time"><small>{period}</small> {clock}</span>
    <span className="choice-detail">{formatDuration(option.durationMinutes)}<i aria-hidden />{option.cycles}주기</span>
  </button>
}

export default function SleepCycleCalculator({ store }: { store: SleepStore }) {
  const now = useCurrentMinute()
  const [mode, setMode] = useState<CalcMode>('now')
  const [times, setTimes] = useState({ bed: '23:30', wake: '07:00' })
  const [latency, setLatency] = useState(15)
  const [cycles, setCycles] = useState(5)
  const saved = store.plan
  const [sheet, setSheet] = useState<'time' | 'info' | 'saved' | 'done' | null>(null)
  const [error, setError] = useState('')
  const reverse = mode === 'wake'
  const time = mode === 'now' ? timeString(now) : times[mode]
  const [period, clock] = formatClockTime(time).split(' ')
  const options = useMemo(() => calculateOptions(mode, time, latency, now)
    .sort((a, b) => PRIORITY.indexOf(a.cycles) - PRIORITY.indexOf(b.cycles)), [mode, time, latency, now])
  const available = options.filter(option => planAvailable(option, now))
  const current = available.find(option => option.cycles === cycles) ?? available[0]
  const anchor = reverse ? options[0].wake : options[0].bedtime
  const timeLabel = mode === 'now' ? '현재 시각' : dayName(anchor, now) + (reverse ? ' 기상' : ' 취침')
  const same = current && saved && current.bedtime.getTime() === saved.bedtime.getTime()
    && current.wake.getTime() === saved.wake.getTime() && current.cycles === saved.cycles

  function close() { setSheet(null) }
  function selectMode(next: CalcMode) {
    setMode(next)
    setError('')
    setCycles(5)
    trackCustom('CalculateSleep')
  }
  async function save() {
    if (store.pending || !current) return
    if (!planAvailable(current, new Date())) {
      setError('선택한 시각이 지났어요. 다시 계산한 시간을 확인해 주세요.')
      return
    }
    try {
      await store.savePlan(current)
    } catch {
      setError(saveError)
      return
    }
    setSheet('done')
    setError('')
    trackCustom('SavePlan')
  }
  async function remove() {
    try { await store.savePlan(null) } catch { return false }
    close()
    return true
  }

  return <>
    <div className="night-intro">
      <div className="night-date"><CalendarDays size={16} aria-hidden />{dateFormat.format(now)}</div>
      <h1>오늘 밤의 수면 계획</h1>
      <p>수면 주기에 맞춰 취침·기상 시간을 찾아보세요.</p>
    </div>
    <div className="planner" aria-busy={store.pending}>
      <section className="setup" aria-label="시간 설정">
        <div className="planner-head">
          <h2 id="setup-title"><MoonStar />시간 설정</h2>
          {saved && <button className="plan-link" disabled={store.pending} onClick={() => setSheet('saved')}><BookmarkCheck size={17} />저장한 계획</button>}
        </div>
        <div className="mode-switch" role="group" aria-label="계산 기준 선택">
          {MODES.map(({id, label}) => <button type="button" key={id} disabled={store.pending} aria-pressed={mode === id}
            onClick={() => selectMode(id)}>{label}</button>)}
        </div>
        <button type="button" className="dial" disabled={store.pending} onClick={() => setSheet('time')} aria-haspopup="dialog"
          aria-label={timeLabel + ' ' + period + ' ' + clock + ', ' + (reverse ? '기상' : '취침') + ' 시간 변경'}>
          <Dial duration={current?.durationMinutes ?? 0} />
          <span className="dial-label">{timeLabel}</span>
          <span className="dial-time"><small>{period}</small>{clock}</span>
          <span className="dial-edit"><Pencil size={13} />시간 변경</span>
        </button>
        <label className="latency"><BedDouble size={21} aria-hidden />잠들기까지
          <span className="latency-input">
            <select value={latency} disabled={store.pending} onChange={e => { setLatency(Number(e.target.value)); setError('') }} aria-label="잠드는 데 걸리는 시간">
              {[0, 5, 10, 15, 20, 25, 30, 45, 60].map(n => <option key={n} value={n}>{n === 0 ? '바로' : n + '분'}</option>)}
            </select>
            <ChevronDown size={16} aria-hidden />
          </span>
        </label>
      </section>
      <section className="suggestions" aria-labelledby="suggestions-title">
        <div className="planner-head">
          <h2 id="suggestions-title">{reverse ? <BedDouble /> : <Sunrise />}{reverse ? '추천 취침 시간' : '추천 기상 시간'}</h2>
          <button className="calc-info" disabled={store.pending} onClick={() => setSheet('info')}>계산 기준<CircleHelp size={16} /></button>
        </div>
        <div className="choices" role="group" aria-label={reverse ? '취침 시간 선택' : '기상 시간 선택'}>
          {options.map(option => <Choice key={option.cycles} pending={store.pending} option={option} now={now} reverse={reverse}
            active={option === current} onSelect={() => { setCycles(option.cycles); setError('') }} />)}
        </div>
        <div className="plan-controls" aria-live="polite">
          {current ? <>
            <p className="plan-hint">{current.recommended
              ? <><Clock3 size={15} />{dayName(current.onset, now)} {formatClockTime(timeString(current.onset))}부터 {formatDuration(current.durationMinutes)} 잘 수 있어요.</>
              : '성인은 보통 하루 7시간 이상의 수면이 필요해요.'}</p>
            <button type="button" className="gold-action" disabled={store.pending} onClick={same ? () => setSheet('saved') : save}>
              {same ? <BookmarkCheck size={20} /> : <Bookmark size={20} />}
              {same ? '저장한 계획 보기' : saved ? '기존 계획 바꾸기' : '수면 계획 저장하기'}
            </button>
          </> : <>
            <p className="plan-hint">선택한 기상 시간에 맞는 취침 시각이 모두 지났어요.</p>
            <button className="gold-action" disabled={store.pending} onClick={() => selectMode('now')}>지금 기준으로 보기</button>
          </>}
          {error && <p role="alert">{error}</p>}
        </div>
      </section>
    </div>
    <TodayTip />
    <ContextProductRecommend hook="편안한 밤을 위한 아이템" productIds={PRODUCTS.map(p => p.id)} location="home_carousel" carousel />
    {sheet === 'time' && <TimeEditor time={time} mode={mode} onClose={close}
      onApply={value => {
        const next = reverse ? 'wake' : 'bed'
        setTimes({ ...times, [next]: value })
        selectMode(next)
        close()
      }} />}
    {sheet === 'info' && <Sheet title="어떻게 계산하나요?" onClose={close}>
      <p className="sheet-note">잠자리에 드는 시각에 잠들기까지 걸리는 시간을 더하고, 한 주기를 90분으로 가정해 3~6주기 뒤의 기상 시각을 계산해요. 기상 시간을 정하면 반대로 계산해요.</p>
      <p className="sheet-note">시계의 색 띠는 12시간 중 선택한 수면 시간을 나타내요. 성인의 일반적인 수면 권장량을 고려해 7시간 30분과 9시간을 먼저 보여드려요.</p>
      <p className="sheet-note">실제 수면 주기는 사람과 날짜에 따라 달라요. 포근은 수면 단계를 측정하거나 기상 알람을 울리지 않아요.</p>
      <a href="#guide" className="guide-link">수면 가이드에서 더 알아보기 →</a>
      <button className="gold-action" onClick={close}>확인</button>
    </Sheet>}
    {saved && (sheet === 'saved' || sheet === 'done') &&
      <PlanSheet store={store} plan={saved} justSaved={sheet === 'done'} onClose={close} onRemove={remove} />}
  </>
}
