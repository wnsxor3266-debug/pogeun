export type ReminderSettings = {
  time: string
  enabled: boolean
}

const STORAGE_KEY = 'pogeun.bedtimeReminder'
const DEFAULT_SETTINGS: ReminderSettings = { time: '23:00', enabled: false }

export function loadReminderSettings(): ReminderSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw)
    if (typeof parsed?.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(parsed.time) || typeof parsed?.enabled !== 'boolean') return DEFAULT_SETTINGS
    return parsed
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveReminderSettings(settings: ReminderSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    return true
  } catch {
    return false
  }
}

export function millisecondsUntil(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  const now = new Date()
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0)
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1)
  }
  return target.getTime() - now.getTime()
}
