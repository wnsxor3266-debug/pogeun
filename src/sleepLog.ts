export type SleepLogEntry = {
  date: string
  bedTime: string
  wakeTime: string
  quality: number
  durationMinutes: number
  score: number
}

const STORAGE_KEY = 'pogeun.sleepLogs'

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

const CLOCK = /^(?:[01]\d|2[0-3]):[0-5]\d$/

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const day = new Date(value + 'T00:00:00Z')
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value
}

export function sleepDurationMinutes(bedTime: string, wakeTime: string): number | null {
  if (!CLOCK.test(bedTime) || !CLOCK.test(wakeTime) || bedTime === wakeTime) return null
  const bed = toMinutes(bedTime)
  let wake = toMinutes(wakeTime)
  if (wake <= bed) wake += 24 * 60
  return wake - bed
}

export function calculateSleepScore(durationMinutes: number, quality: number): number {
  const idealMin = 420
  const idealMax = 540

  let durationScore: number
  if (durationMinutes < idealMin) {
    durationScore = 70 - (idealMin - durationMinutes) / 6
  } else if (durationMinutes > idealMax) {
    durationScore = 70 - (durationMinutes - idealMax) / 8
  } else {
    durationScore = 70
  }
  durationScore = Math.max(0, Math.min(70, durationScore))

  const qualityScore = (quality / 5) * 30

  return Math.round(Math.max(0, Math.min(100, durationScore + qualityScore)))
}

export function getTodayDate(): string {
  return localDateKey(new Date())
}

export function localDateKey(now: Date): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  date.setDate(date.getDate() + delta)
  const yy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

export function calculateStreak(entries: SleepLogEntry[]): number {
  if (entries.length === 0) return 0

  const dateSet = new Set(entries.map((e) => e.date))
  const today = getTodayDate()
  const yesterday = addDays(today, -1)

  let cursor: string
  if (dateSet.has(today)) {
    cursor = today
  } else if (dateSet.has(yesterday)) {
    cursor = yesterday
  } else {
    return 0
  }

  let streak = 0
  while (dateSet.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function formatDateLabel(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number)
  return `${m}월 ${d}일`
}

export function formatShortDate(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number)
  return `${m}/${d}`
}

export function formatClockTime(time: string): string {
  const [hours, minutes] = time.split(':').map(Number)
  const period = hours < 12 ? '오전' : '오후'
  let hours12 = hours % 12
  if (hours12 === 0) hours12 = 12
  return `${period} ${hours12}:${String(minutes).padStart(2, '0')}`
}

function isSleepLog(value: unknown): value is SleepLogEntry {
  if (!value || typeof value !== 'object') return false
  const entry = value as SleepLogEntry
  return validDate(entry.date) && CLOCK.test(entry.bedTime) && CLOCK.test(entry.wakeTime)
    && Number.isInteger(entry.quality) && entry.quality >= 1 && entry.quality <= 5
    && Number.isInteger(entry.durationMinutes) && entry.durationMinutes > 0 && entry.durationMinutes <= 1440
    && Number.isInteger(entry.score) && entry.score >= 0 && entry.score <= 100
}

// Read again before each write so updates in another tab are preserved.
function readStoredLogs(): unknown[] {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (raw == null) return []
  const parsed: unknown = JSON.parse(raw)
  if (!Array.isArray(parsed)) throw new Error('Invalid sleep log storage')
  return parsed
}

export function loadSleepLogs(): SleepLogEntry[] {
  try {
    return readStoredLogs().filter(isSleepLog)
  } catch {
    return []
  }
}

function updateStoredLog(date: string, entry?: SleepLogEntry) {
  // Keep unrecognized rows intact. Storage errors must reach the UI.
  const rows = readStoredLogs()
  const logs = rows.filter(isSleepLog).filter((row) => row.date !== date)
  if (entry) logs.push(entry)
  logs.sort((a, b) => a.date.localeCompare(b.date))
  const unknown = rows.filter((row) => !isSleepLog(row))
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...logs, ...unknown]))
}

export function deleteSleepLog(date: string) {
  updateStoredLog(date)
}

export function buildSleepLog(bedTime: string, wakeTime: string, quality: number, date = getTodayDate()): SleepLogEntry {
  const durationMinutes = sleepDurationMinutes(bedTime, wakeTime)
  if (durationMinutes === null || !Number.isInteger(quality) || quality < 1 || quality > 5
    || !validDate(date) || date > getTodayDate()) {
    throw new RangeError('Invalid sleep log')
  }
  const score = calculateSleepScore(durationMinutes, quality)
  return {
    date,
    bedTime,
    wakeTime,
    quality,
    durationMinutes,
    score,
  }
}

export function addSleepLog(bedTime: string, wakeTime: string, quality: number, date = getTodayDate()): SleepLogEntry {
  const entry = buildSleepLog(bedTime, wakeTime, quality, date)
  updateStoredLog(date, entry)

  return entry
}
