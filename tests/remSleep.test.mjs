import assert from 'node:assert/strict'
import test from 'node:test'
import {
  calculateOptions,
  getBedOptionsFromWakeTime,
  getWakeOptionsFromBedTime,
  getWakeOptionsFromNow,
} from '../src/remSleep.ts'

// Pin the local clock for deterministic DST checks regardless of the test host.
process.env.TZ = 'America/New_York'

test('now uses the current minute and counts sleep from onset across midnight', () => {
  const now = new Date('2026-12-31T23:55:59.123')
  const plans = calculateOptions('now', '', 15, now)
  assert.deepEqual(plans.map(p => [p.cycles, p.durationMinutes, p.recommended]), [
    [3, 270, false], [4, 360, false], [5, 450, true], [6, 540, true],
  ])
  assert.deepEqual(plans[2], {
    cycles: 5,
    durationMinutes: 450,
    bedtime: new Date('2026-12-31T23:55'),
    onset: new Date('2027-01-01T00:10'),
    wake: new Date('2027-01-01T07:40'),
    recommended: true,
  })
  assert.deepEqual(now, new Date('2026-12-31T23:55:59.123'))
})

test('bedtime resolves to this minute, later today or tomorrow with either latency bound', () => {
  const now = new Date('2028-02-28T22:40:35')
  const [same] = calculateOptions('bed', '22:40', 0, now)
  assert.deepEqual(same.bedtime, new Date('2028-02-28T22:40'))
  assert.deepEqual(same.onset, same.bedtime)
  assert.deepEqual(same.wake, new Date('2028-02-29T03:10'))
  const [later] = calculateOptions('bed', '23:10', 120, now)
  assert.deepEqual(later.bedtime, new Date('2028-02-28T23:10'))
  assert.deepEqual(later.onset, new Date('2028-02-29T01:10'))
  assert.deepEqual(later.wake, new Date('2028-02-29T05:40'))
  const [tomorrow] = calculateOptions('bed', '22:39', 10, now)
  assert.deepEqual(tomorrow.bedtime, new Date('2028-02-29T22:39'))
})

test('wake keeps the target fixed even for bedtimes that have passed', () => {
  const now = new Date('2026-05-01T23:30')
  const plans = calculateOptions('wake', '07:00', 15, now)
  for (const plan of plans) {
    assert.deepEqual(plan.wake, new Date('2026-05-02T07:00'))
    assert.equal(plan.wake - plan.onset, plan.durationMinutes * 60_000)
    assert.equal(plan.onset - plan.bedtime, 15 * 60_000)
  }
  assert.deepEqual(plans[1].bedtime, new Date('2026-05-02T00:45'))
  assert.deepEqual(plans[2].bedtime, new Date('2026-05-01T23:15'))
  assert.deepEqual(plans[3].bedtime, new Date('2026-05-01T21:45'))
  const [same] = calculateOptions('wake', '07:00', 0, new Date('2026-05-02T07:00:59'))
  assert.deepEqual(same.wake, new Date('2026-05-02T07:00'))
})

test('spring forward preserves elapsed sleep and skips nonexistent clock times', () => {
  const now = new Date('2026-03-08T00:00:00-05:00')
  const [plan] = calculateOptions('bed', '01:50', 20, now)
  assert.deepEqual(plan.onset, new Date('2026-03-08T03:10:00-04:00'))
  assert.deepEqual(plan.wake, new Date('2026-03-08T07:40:00-04:00'))
  const [next] = calculateOptions('bed', '02:30', 0, now)
  assert.deepEqual(next.bedtime, new Date('2026-03-09T02:30:00-04:00'))
})

test('fall back picks the next instance of a repeated minute', () => {
  const before = new Date('2026-11-01T01:05:00-04:00')
  const between = new Date('2026-11-01T01:45:00-04:00')
  const [first] = calculateOptions('wake', '01:30', 0, before)
  const [second] = calculateOptions('wake', '01:30', 0, between)
  assert.deepEqual(first.wake, new Date('2026-11-01T01:30:00-04:00'))
  assert.deepEqual(second.wake, new Date('2026-11-01T01:30:00-05:00'))
  assert.equal(second.onset - first.onset, 60 * 60_000)
  assert.deepEqual(calculateOptions('now', '', 0, second.wake)[0].bedtime, second.wake)
})

test('invalid inputs produce no suggestions', () => {
  const now = new Date('2026-05-01T08:30')
  for (const time of ['', '7:00', '24:00', '23:60', '08:30:45']) {
    assert.deepEqual(calculateOptions('wake', time, 15, now), [])
  }
  for (const latency of [-1, 1.5, 121, NaN]) {
    assert.deepEqual(calculateOptions('bed', '22:00', latency, now), [])
  }
  assert.deepEqual(calculateOptions('now', '', 0, new Date(NaN)), [])
})

test('legacy options retain Korean labels, ratings and the 15-minute default', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-05-01T07:15:55') })
  const wake = getWakeOptionsFromBedTime('07:15')
  assert.deepEqual(wake[0], {
    cycles: 3, timeLabel: '오후 12:00', durationLabel: '3주기 · 4시간 30분',
    stars: 1, recommended: false,
  })
  assert.deepEqual(getBedOptionsFromWakeTime('07:45')[2], {
    cycles: 5, timeLabel: '오전 12:00', durationLabel: '5주기 · 7시간 30분',
    stars: 3, recommended: true,
  })
  assert.deepEqual(getWakeOptionsFromNow(), wake)
  assert.deepEqual(wake.map(p => p.stars), [1, 2, 3, 3])
})
