import { useRef, useState, type FormEvent } from 'react'
import { Moon, Sun } from 'lucide-react'
import { formatDuration } from '../sleepAge'
import {
  addDays,
  calculateStreak,
  formatClockTime,
  formatDateLabel,
  formatShortDate,
  getTodayDate,
  localDateKey,
  sleepDurationMinutes,
  type SleepLogEntry,
} from '../sleepLog'
import type { SleepStore } from '../useSleepStore'
import { timeString } from '../sleepPlan'
import TodayTip from './TodayTip'
import SleepExport from './SleepExport'
import './SleepLog.css'

const FEELINGS = ['뒤척였어요', '자주 깼어요', '보통이었어요', '잘 잤어요', '푹 잤어요']
const DEFAULTS = { bedTime: '23:30', wakeTime: '07:00', quality: 3 }
const PAGE_SIZE = 7

function Feeling({ value }: { value: number }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="16" cy="16" r="13" />
      {value === 5 ? (
        <path d="M9 13q2-4 4 0m6 0q2-4 4 0" />
      ) : value === 1 ? (
        <path d="m9 11 4 2-4 2m14-4-4 2 4 2" />
      ) : (
        <path d="M11 12v1.5m10-1.5v1.5" strokeWidth="2.4" />
      )}
      <path d={`M11 20Q16 ${20 + (value - 3) * 3.6} 21 20`} />
    </svg>
  )
}

function ScoreChart({ logs, end }: { logs: SleepLogEntry[]; end: string }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(end, i - 6))
  const entries = logs.filter((entry) => entry.date >= days[0] && entry.date <= end)
  const mean = (key: 'score' | 'durationMinutes') =>
    Math.round(entries.reduce((total, entry) => total + entry[key], 0) / entries.length)

  return (
    <section className="sl-panel sl-summary" aria-label="일주일 수면 요약">
      <div className="sl-row">
        <h2>주간 수면 점수</h2>
        <span>{formatShortDate(days[0])} – {formatShortDate(end)}</span>
      </div>
      {entries.length > 0 ? (
        <dl className="sl-means">
          <div><dt>평균 점수</dt><dd>{mean('score')}<span>점</span></dd></div>
          <div><dt>평균 수면</dt><dd>{formatDuration(mean('durationMinutes'))}</dd></div>
        </dl>
      ) : (
        <div className="sl-empty">
          <svg viewBox="0 0 100 60" fill="none" aria-hidden="true">
            <path d="M52 4a20 20 0 1 0 18 26A20 20 0 0 1 52 4" fill="#efcc87" />
            <path d="M25 51a9 9 0 0 1 1-18 15 15 0 0 1 28 3 8 8 0 1 1 2 15Z" stroke="#bdc4df" strokeWidth="1.8" fill="#373d5c" />
            <path d="m74 6 1.7 5.3L81 13l-5.3 1.7L74 20l-1.7-5.3L67 13l5.3-1.7ZM21 13l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" fill="#efcc87" />
            <circle cx="84" cy="29" r="1.7" fill="#bdc4df" />
          </svg>
          <p>이 기간에는 아직 기록이 없어요.</p>
          <span>수면을 기록하면 날짜별 점수를 볼 수 있어요.</span>
        </div>
      )}
      <ol className="sl-chart" aria-label="날짜별 수면 점수">
        {days.map((date) => {
          const entry = entries.find((log) => log.date === date)
          return (
            <li key={date} data-current={date === end}>
              <div className="sl-bar-area">
                {entry ? (
                  <div className="sl-bar" style={{ height: entry.score + '%' }}>
                    <span>{entry.score}</span>
                  </div>
                ) : <span aria-label="기록 없음">–</span>}
              </div>
              <time dateTime={date}>{formatShortDate(date)}</time>
            </li>
          )
        })}
      </ol>
      <details className="sl-method">
        <summary>점수는 어떻게 계산하나요?</summary>
        <p>수면 시간 70점과 직접 고른 수면의 질 30점을 더해요. 7~9시간이면 시간 점수는 만점이에요. 기록이 있는 날만 평균에 포함하며, 점수는 생활 습관을 돌아보는 참고용이에요.</p>
      </details>
    </section>
  )
}

function SleepLog({ store }: { store: SleepStore }) {
  const today = getTodayDate()
  const {plan, logs, pending} = store
  const [date, setDate] = useState(today)
  const existing = logs.find((entry) => entry.date === date)
  const [draft, setDraft] = useState<typeof DEFAULTS>(existing ?? DEFAULTS)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [deleteMessage, setDeleteMessage] = useState('')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const form = useRef<HTMLFormElement>(null)

  const { bedTime, wakeTime, quality } = draft
  const duration = sleepDurationMinutes(bedTime, wakeTime)
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today
  const history = [...logs].sort((a, b) => b.date.localeCompare(a.date))
  const streak = calculateStreak(logs)
  const reference = plan && localDateKey(plan.wake) === date && plan.wake <= new Date() ? plan : null
  const difference = reference && duration ? duration - reference.durationMinutes : null

  function changeDate(day: string) {
    setDate(day)
    setDraft(logs.find((entry) => entry.date === day) ?? DEFAULTS)
    setSaved(false)
    setSaveError(false)
    setDeleting(null)
  }

  function edit(day: string) {
    changeDate(day)
    form.current?.focus({ preventScroll: true })
    form.current?.scrollIntoView({ block: 'start' })
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || !validDate || duration === null) return
    try {
      await store.saveLog(bedTime, wakeTime, quality, date)
    } catch {
      setSaveError(true)
      return
    }
    setSaved(true)
    setSaveError(false)
    setDeleteMessage('')
    setDeleting(null)
  }

  async function remove(day: string) {
    try {
      await store.removeLog(day)
    } catch {
      setDeleteMessage('삭제하지 못했어요. 저장 상태를 확인하고 다시 시도해 주세요.')
      return
    }
    if (day === date) {
      setDraft(DEFAULTS)
      setSaved(false)
      setSaveError(false)
    }
    setDeleting(null)
    setDeleteMessage(formatDateLabel(day) + ' 기록을 삭제했어요.')
  }

  return (
    <div className="sleep-log sl-page">
      <header className="sl-heading">
        <div>
          <h1>수면 기록</h1>
          <p>잠든 시간과 일어난 시간을 기록해 보세요.</p>
        </div>
        {streak > 0 && <strong className="sl-streak"><Moon size={17} aria-hidden />{streak}일 연속 기록</strong>}
      </header>

      <div className="sl-panels">
        <form
          className="sl-panel sl-form"
          ref={form}
          tabIndex={-1}
          aria-label="수면 기록 입력"
          aria-busy={pending}
          onSubmit={save}
          onChange={() => { setSaved(false); setSaveError(false) }}
        >
          <div className="sl-row">
            <label htmlFor="log-date">일어난 날</label>
            <div className="sl-date">
              {date !== today && <button type="button" disabled={pending} onClick={() => changeDate(today)}>오늘</button>}
              <input
                id="log-date" type="date" disabled={pending} value={date} max={today} required
                aria-invalid={!validDate} onChange={(e) => changeDate(e.target.value)}
              />
            </div>
          </div>
          {!validDate && <p className="sl-error" role="alert">오늘 또는 지난 날짜를 선택해 주세요.</p>}

          {reference && <div className="sl-reference">
            <div>
              <strong>저장한 계획</strong>
              <span>{formatClockTime(timeString(reference.onset))} – {formatClockTime(timeString(reference.wake))}</span>
              {!existing && <button type="button" disabled={pending} onClick={() => setDraft({
                ...draft, bedTime: timeString(reference.onset), wakeTime: timeString(reference.wake),
              })}>시간 불러오기</button>}
            </div>
            <p>예상 시간이에요. 실제로 잠들고 일어난 시간을 확인해 주세요.</p>
          </div>}
          <div className="sl-times">
            <label>
              <span><Moon size={18} aria-hidden />잠든 시간</span>
              <input type="time" required disabled={pending} value={bedTime} aria-invalid={duration === null}
                onChange={(e) => setDraft({ ...draft, bedTime: e.target.value })} />
            </label>
            <label>
              <span><Sun size={18} aria-hidden />일어난 시간</span>
              <input type="time" required disabled={pending} value={wakeTime} aria-invalid={duration === null}
                onChange={(e) => setDraft({ ...draft, wakeTime: e.target.value })} />
            </label>
          </div>
          {duration === null ? (
            <p className="sl-error" role="alert">{bedTime && wakeTime ? '잠든 시간과 일어난 시간이 같아요. 다시 확인해 주세요.' : '두 시각을 모두 입력해 주세요.'}</p>
          ) : (
            <p className="sl-duration" aria-live="polite">
              {bedTime > wakeTime ? '전날부터' : '당일에'} 총 <strong>{formatDuration(duration)}</strong> 잤어요
            </p>
          )}

          {difference !== null && <p className="sl-difference">
            {difference === 0 ? '계획한 수면 시간과 같아요.' :
              '계획보다 ' + formatDuration(Math.abs(difference)) + (difference > 0 ? ' 더 길어요.' : ' 더 짧아요.')}
          </p>}
          <fieldset className="sl-feelings" disabled={pending}>
            <legend>수면의 질</legend>
            <span>{FEELINGS[quality - 1]}</span>
            <div>
              {FEELINGS.map((label, index) => (
                <label key={label} title={label}>
                  <input type="radio" name="sleep-quality" value={index + 1}
                    aria-label={`${index + 1}점 · ${label}`} checked={quality === index + 1}
                    onChange={() => setDraft({ ...draft, quality: index + 1 })} />
                  <Feeling value={index + 1} />
                  {index + 1}
                </label>
              ))}
            </div>
          </fieldset>

          <button className="sl-save" type="submit" disabled={!validDate || duration === null || pending}>
            {existing ? '기록 수정하기' : '기록 저장하기'}
          </button>
          {saveError && <p className="sl-error" role="alert">저장하지 못했어요. 연결 및 저장 권한을 확인하고 다시 시도해 주세요.</p>}
          {saved && existing && <p className="sl-saved" role="status">{formatDateLabel(date)} 기록을 저장했어요. 수면 점수는 {existing.score}점이에요.</p>}
          <p className="sl-private">{store.synced ? '기록은 내 계정에 저장돼요.' : '기록은 이 기기의 현재 브라우저에만 저장돼요.'}</p>
        </form>
        <ScoreChart logs={logs} end={validDate ? date : today} />
      </div>

      {saved && <TodayTip placement="log" />}

      {(history.length > 0 || deleteMessage) && (
        <section className="sl-history" aria-label="저장한 수면 기록">
          <h2>지난 기록 <span>{history.length}</span></h2>
          {deleteMessage && <p role="status">{deleteMessage}</p>}
          <ul>
            {history.slice(0, limit).map((entry) => {
              const day = entry.date
              const dateLabel = (day.slice(0, 4) === today.slice(0, 4) ? '' : day.slice(0, 4) + '년 ') + formatDateLabel(day)
              return (
                <li key={day}>
                  <time dateTime={day}>{dateLabel}</time>
                  <span className="sl-period">{formatClockTime(entry.bedTime)} – {formatClockTime(entry.wakeTime)}</span>
                  <strong>{formatDuration(entry.durationMinutes)}</strong>
                  <span className="sl-quality">{FEELINGS[entry.quality - 1]}</span>
                  <b>{entry.score}점</b>
                  <div className="sl-actions">
                    {deleting === day ? (
                      <>
                        <span>삭제할까요?</span>
                        <button disabled={pending} onClick={() => setDeleting(null)}>취소</button>
                        <button disabled={pending} className="sl-danger" onClick={() => remove(day)}>삭제 확인</button>
                      </>
                    ) : (
                      <>
                        <button disabled={pending} aria-label={dateLabel + ' 기록 수정'} onClick={() => edit(day)}>수정</button>
                        <button disabled={pending} aria-label={dateLabel + ' 기록 삭제'} onClick={() => { setDeleting(day); setDeleteMessage('') }}>삭제</button>
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          {limit < history.length && <button className="sl-more" onClick={() => setLimit(limit + PAGE_SIZE)}>기록 더 보기</button>}
        </section>
      )}
      <SleepExport store={store} />
    </div>
  )
}

export default SleepLog
