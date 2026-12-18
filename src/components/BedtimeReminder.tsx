import { useEffect, useState } from 'react'
import { Bell, BellRing } from 'lucide-react'
import { loadReminderSettings, millisecondsUntil, saveReminderSettings } from '../bedtimeReminder'
import { formatClockTime } from '../sleepLog'
import Sheet from './Sheet'
import TodayTip from './TodayTip'

const supported = typeof window !== 'undefined' && 'Notification' in window
const reminderTitle = '포근'

export default function BedtimeReminder() {
  const [settings, setSettings] = useState(loadReminderSettings)
  const [open, setOpen] = useState(false)
  const [time, setTime] = useState(settings.time)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [permission, setPermission] = useState(() => supported ? Notification.permission : 'denied')
  const valid = /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  const active = settings.enabled && permission === 'granted'
  useEffect(() => {
    const sync = () => { if (supported) setPermission(Notification.permission) }
    window.addEventListener('focus', sync)
    return () => window.removeEventListener('focus', sync)
  }, [])
  useEffect(() => {
    if (!active) return
    let timer: number
    let stopped = false
    function schedule() {
      timer = window.setTimeout(async () => {
        try {
          const options = { body: '슬슬 잘 시간이에요', icon: '/icon-192.png' }
          const registration = await navigator.serviceWorker?.getRegistration()
          if (registration?.active) await registration.showNotification(reminderTitle, options)
          else new Notification(reminderTitle, options)
          if (!stopped) schedule()
        } catch {
          setError('이 브라우저에서 알림을 보낼 수 없어요. 알림 권한을 확인해 주세요.')
          setSettings(prev => ({ ...prev, enabled: false }))
        }
      }, millisecondsUntil(settings.time))
    }
    schedule()
    return () => { stopped = true; window.clearTimeout(timer) }
  }, [settings.time, active])

  async function save(enabled: boolean) {
    setPending(true)
    setError('')
    try {
      if (enabled) {
        const grant = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
        setPermission(grant)
        if (grant !== 'granted') {
          setError('알림 권한이 필요해요. 브라우저 설정에서 허용해 주세요.')
          return
        }
      }
      const next = { enabled, time: enabled ? time : settings.time }
      if (!saveReminderSettings(next)) {
        setError('브라우저에서 저장을 허용해 주세요.')
        return
      }
      setSettings(next)
      setOpen(false)
    } catch {
      setError('이 환경에서는 알림을 설정할 수 없어요.')
    } finally { setPending(false) }
  }

  return (
    <>
      <button className="bell-button" aria-haspopup="dialog" onClick={() => {
        setTime(settings.time)
        setOpen(true)
      }}>
        {active ? <BellRing size={17} aria-hidden /> : <Bell size={17} aria-hidden />}
        <span>취침 알림</span>{active && <strong>{settings.time}</strong>}
      </button>
      {open && <Sheet title="취침 알림" onClose={() => setOpen(false)}>
        <p className="sheet-note">{active ? '매일 ' + formatClockTime(settings.time) + '에 알려드려요.' : '잠자리를 준비할 시간을 정해 보세요.'}</p>
        <label className="time-field">매일 알림
          <input type="time" value={time} onChange={e => setTime(e.target.value)} />
        </label>
        <p className="sheet-note">이 페이지를 열어 둔 동안에만 작동해요. 절전 모드에서는 늦어질 수 있어요. 기상 알람은 휴대폰 시계에서 설정해 주세요.</p>
        {!supported && <p role="alert">이 브라우저는 알림을 지원하지 않아요.</p>}
        {error && <p role="alert">{error}</p>}
        <button className="gold-action" disabled={!valid || !supported || pending} onClick={() => save(true)}>
          {active ? '시간 저장하기' : '취침 알림 켜기'}
        </button>
        {settings.enabled && <button className="quiet-action" disabled={pending} onClick={() => save(false)}>취침 알림 끄기</button>}
        <TodayTip placement="reminder" />
      </Sheet>}
    </>
  )
}
