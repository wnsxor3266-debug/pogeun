import type { PlanOption } from './remSleep'
import type { SleepLogEntry } from './sleepLog'

export type StoredPlan = { bedtime: number; latency: number; cycles: number }
export type SleepData = { logs: SleepLogEntry[]; plan: StoredPlan | null }
export type AccountRow = SleepData & {
  revision: number
  consent_at: string
  consent_version: string
  updated_at: string
}

const MINUTE = 60_000
const MAX_DATE_MS = 8_640_000_000_000_000
const CLOCK = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/

// Never include the original payload, identifiers or health data in errors.
function check(valid: boolean): asserts valid {
  if (!valid) throw new TypeError('Invalid sleep account data')
}

function record(value: unknown): Record<string, unknown> {
  check(typeof value === 'object' && value !== null && !Array.isArray(value))
  return value as Record<string, unknown>
}

function integer(value: unknown, min: number, max: number): number {
  check(typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max)
  return value
}

// Validate a calendar key in UTC, but keep the original local day across devices.
function calendarDay(value: unknown): string {
  check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !value.startsWith('0000'))
  const day = new Date(value + 'T00:00:00Z')
  check(Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value)
  return value
}

function timestamp(value: unknown): string {
  check(typeof value === 'string' && TIMESTAMP.test(value) && Number.isFinite(Date.parse(value)))
  calendarDay(value.slice(0, 10))
  return value
}

function parsePlan(value: unknown): StoredPlan | null {
  if (value === null) return null
  const raw = record(value)
  const latency = integer(raw.latency, 0, 120)
  const cycles = integer(raw.cycles, 3, 6)
  const bedtime = integer(raw.bedtime, -MAX_DATE_MS, MAX_DATE_MS - (latency + cycles * 90) * MINUTE)
  return { bedtime, latency, cycles }
}

export function packPlan(plan: PlanOption | null): StoredPlan | null {
  if (plan === null) return null
  check(plan?.bedtime instanceof Date && plan.onset instanceof Date && plan.wake instanceof Date)
  const bedtime = plan.bedtime.getTime()
  const latency = (plan.onset.getTime() - bedtime) / MINUTE
  const stored = parsePlan({ bedtime, latency, cycles: plan.cycles })
  check(stored !== null && plan.durationMinutes === stored.cycles * 90
    && plan.wake.getTime() === plan.onset.getTime() + plan.durationMinutes * MINUTE
    && plan.recommended === (stored.cycles >= 5))
  return stored
}

export function unpackPlan(value: StoredPlan | null): PlanOption | null {
  const stored = parsePlan(value)
  if (stored === null) return null
  const { bedtime, latency, cycles } = stored
  const onset = bedtime + latency * MINUTE
  const durationMinutes = cycles * 90
  return {
    bedtime: new Date(bedtime), onset: new Date(onset), wake: new Date(onset + durationMinutes * MINUTE),
    cycles, durationMinutes, recommended: cycles >= 5,
  }
}

// Rebuild each object from allowed fields, including for explicitly imported guest data.
export function parseSleepData(value: unknown): SleepData {
  const raw = record(value)
  check(Array.isArray(raw.logs))
  const dates = new Set<string>()
  const logs: SleepLogEntry[] = []
  for (const item of raw.logs) {
    const row = record(item)
    const date = calendarDay(row.date)
    const { bedTime, wakeTime } = row
    check(!dates.has(date))
    check(typeof bedTime === 'string' && CLOCK.test(bedTime))
    check(typeof wakeTime === 'string' && CLOCK.test(wakeTime))
    dates.add(date)
    logs.push({
      date, bedTime, wakeTime,
      quality: integer(row.quality, 1, 5),
      durationMinutes: integer(row.durationMinutes, 1, 1440),
      score: integer(row.score, 0, 100),
    })
  }
  return { logs, plan: parsePlan(raw.plan) }
}

export function parseAccountRow(value: unknown): AccountRow {
  const raw = record(value)
  const { consent_version } = raw
  check(typeof consent_version === 'string' && consent_version.trim().length > 0)
  return {
    ...parseSleepData(raw),
    revision: integer(raw.revision, 0, Number.MAX_SAFE_INTEGER),
    consent_version,
    consent_at: timestamp(raw.consent_at),
    updated_at: timestamp(raw.updated_at),
  }
}

export function importGuestData(current: SleepData, guest: SleepData): SleepData {
  const cloud = parseSleepData(current)
  const local = parseSleepData(guest)
  const existing = new Set(cloud.logs.map((log) => log.date))
  const logs = cloud.logs.concat(local.logs.filter((log) => !existing.has(log.date)))
  logs.sort((a, b) => a.date.localeCompare(b.date))
  return { logs, plan: cloud.plan ?? local.plan }
}
