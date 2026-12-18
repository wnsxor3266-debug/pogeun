import type { PlanOption } from './remSleep'

const PLAN_KEY = 'pogeun.sleepPlan.v1'
const MINUTE = 60_000

export function planAvailable(plan: PlanOption, now: Date) {
  return plan.bedtime.getTime() >= Math.floor(now.getTime() / MINUTE) * MINUTE
}

export function loadPlan(): PlanOption | null {
  try {
    const value = JSON.parse(localStorage.getItem(PLAN_KEY) ?? 'null')
    if (!value || !Number.isSafeInteger(value.bedtime) || !Number.isInteger(value.latency)
      || value.latency < 0 || value.latency > 120 || ![3, 4, 5, 6].includes(value.cycles)) return null
    const onset = value.bedtime + value.latency * MINUTE
    const durationMinutes = value.cycles * 90
    const wake = new Date(onset + durationMinutes * MINUTE)
    if (!Number.isFinite(wake.getTime()) || !Number.isFinite(new Date(value.bedtime).getTime())) return null
    return {
      bedtime: new Date(value.bedtime), onset: new Date(onset), wake,
      durationMinutes, cycles: value.cycles, recommended: value.cycles >= 5,
    }
  } catch {
    return null
  }
}

export function storePlan(plan: PlanOption | null) {
  try {
    if (plan) {
      const bedtime = plan.bedtime.getTime()
      const latency = (plan.onset.getTime() - bedtime) / MINUTE
      localStorage.setItem(PLAN_KEY, JSON.stringify({ bedtime, latency, cycles: plan.cycles }))
    } else {
      localStorage.removeItem(PLAN_KEY)
    }
    return true
  } catch {
    return false
  }
}

export function timeString(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return pad(date.getHours()) + ':' + pad(date.getMinutes())
}

export function dayName(date: Date, now: Date) {
  if (date.toDateString() === now.toDateString()) return '오늘'
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  if (date.toDateString() === tomorrow.toDateString()) return '내일'
  return date.getMonth() + 1 + '월 ' + date.getDate() + '일'
}
