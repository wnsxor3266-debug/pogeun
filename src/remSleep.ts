const CYCLE_MINUTES = 90
const FALL_ASLEEP_MINUTES = 15
const CYCLE_COUNTS = [3, 4, 5, 6]
const MINUTE_MS = 60_000

export type CalcMode = 'now' | 'bed' | 'wake'

export type PlanOption = {
  cycles: number
  durationMinutes: number
  bedtime: Date
  onset: Date
  wake: Date
  recommended: boolean
}

function nextLocalMinute(time: string, start: number): number | undefined {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return
  const [hours, minutes] = time.split(':').map(Number)
  // Walk elapsed minutes so a repeated hour can match twice and a skipped one
  // never silently changes the requested clock time.
  const candidate = new Date(start)
  while (Number.isFinite(candidate.getTime())) {
    if (candidate.getHours() === hours && candidate.getMinutes() === minutes) {
      return candidate.getTime()
    }
    candidate.setTime(candidate.getTime() + MINUTE_MS)
  }
}

/** All clock times are local. Duration counts sleep only, excluding latency. */
export function calculateOptions(
  mode: CalcMode,
  time: string,
  latency: number,
  now: Date,
): PlanOption[] {
  if (!Number.isInteger(latency) || latency < 0 || latency > 120) return []
  if (!Number.isFinite(now.getTime())) return []
  const currentMinute = Math.floor(now.getTime() / MINUTE_MS) * MINUTE_MS
  const anchor = mode === 'now' ? currentMinute : nextLocalMinute(time, currentMinute)
  if (anchor === undefined) return []

  return CYCLE_COUNTS.map((cycles) => {
    const durationMinutes = cycles * CYCLE_MINUTES
    const onset = mode === 'wake'
      ? anchor - durationMinutes * MINUTE_MS
      : anchor + latency * MINUTE_MS
    return {
      cycles,
      durationMinutes,
      bedtime: new Date(onset - latency * MINUTE_MS),
      onset: new Date(onset),
      wake: new Date(onset + durationMinutes * MINUTE_MS),
      recommended: cycles >= 5,
    }
  })
}

export type CycleOption = {
  cycles: number
  timeLabel: string
  durationLabel: string
  stars: number
  recommended: boolean
}

function formatTimeLabel(date: Date): string {
  const hours24 = date.getHours()
  const minutes = date.getMinutes()
  const period = hours24 < 12 ? '오전' : '오후'
  let hours12 = hours24 % 12
  if (hours12 === 0) hours12 = 12
  return `${period} ${hours12}:${String(minutes).padStart(2, '0')}`
}

function formatCycleDuration(cycles: number): string {
  const totalMinutes = cycles * CYCLE_MINUTES
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  const durationLabel = minutes === 0 ? `${hours}시간` : `${hours}시간 ${minutes}분`
  return `${cycles}주기 · ${durationLabel}`
}

function rateCycles(cycles: number): number {
  if (cycles >= 5) return 3
  if (cycles === 4) return 2
  return 1
}

function buildOptions(mode: CalcMode, time: string): CycleOption[] {
  const plans = calculateOptions(mode, time, FALL_ASLEEP_MINUTES, new Date())
  return plans.map(({ cycles, bedtime, wake, recommended }) => ({
    cycles,
    timeLabel: formatTimeLabel(mode === 'wake' ? bedtime : wake),
    durationLabel: formatCycleDuration(cycles),
    stars: rateCycles(cycles),
    recommended,
  }))
}

export function getWakeOptionsFromNow(): CycleOption[] {
  return buildOptions('now', '')
}

export function getWakeOptionsFromBedTime(bedTime: string): CycleOption[] {
  return buildOptions('bed', bedTime)
}

export function getBedOptionsFromWakeTime(wakeTime: string): CycleOption[] {
  return buildOptions('wake', wakeTime)
}
