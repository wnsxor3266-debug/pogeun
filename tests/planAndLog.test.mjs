import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { calculateOptions } from '../src/remSleep.ts'
import { dayName, loadPlan, planAvailable, storePlan, timeString } from '../src/sleepPlan.ts'
import { addSleepLog, deleteSleepLog, loadSleepLogs, localDateKey, sleepDurationMinutes } from '../src/sleepLog.ts'

process.env.TZ = 'Asia/Seoul'
const now = new Date('2026-12-31T23:45:51')
const storage = new Map()
beforeEach(() => {
  storage.clear()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  } })
})

test('one saved plan across New Year, local day labels and exact onset, no automatic log', () => {
  const plans = calculateOptions('now', '', 15, now)
  assert.equal(storePlan(plans[2]), true)
  const saved = loadPlan()
  assert.deepEqual(saved, plans[2])
  assert.equal(dayName(saved.bedtime, now), '오늘')
  assert.equal(dayName(saved.onset, now), '내일')
  assert.equal(localDateKey(saved.wake), '2027-01-01')
  assert.equal(timeString(saved.onset), '00:00')
  assert.equal(timeString(saved.wake), '07:30')
  assert.deepEqual(loadSleepLogs(), [])
  storePlan(plans[3])
  assert.deepEqual(loadPlan(), plans[3])
  assert.equal(storePlan(null), true)
  assert.equal(loadPlan(), null)
})

test('past bedtimes become unavailable and the current minute is still allowed', () => {
  const plans = calculateOptions('wake', '07:30', 15, now)
  assert.deepEqual(plans.map(p => planAvailable(p, now)), [true, true, true, false])
  assert.equal(planAvailable(plans[2], new Date('2026-12-31T23:46:00')), false)
  assert.equal(calculateOptions('wake', '02:30', 15, now).some(p => planAvailable(p, now)), false)
})

test('old logs survive editing, duplicate dates are replaced, deletion does not touch a saved plan', () => {
  const plan = calculateOptions('bed', '22:00', 5, now)[0]
  storePlan(plan)
  const previous = addSleepLog('23:20', '06:00', 4, '2023-01-31')
  const next = addSleepLog('23:30', '07:00', 5, '2023-02-01')
  assert.equal(next.score, 100)
  assert.equal(next.durationMinutes, 450)
  assert.equal(sleepDurationMinutes('00:10', '06:20'), 370)
  assert.equal(sleepDurationMinutes('07:00', '07:00'), null)
  const edit = addSleepLog('23:30', '07:10', 4, '2023-02-01')
  assert.deepEqual(loadSleepLogs(), [previous, edit])
  deleteSleepLog('2023-02-01')
  assert.deepEqual(loadSleepLogs(), [previous])
  assert.deepEqual(loadPlan(), plan)
})

test('corrupted storage and invalid dates do not overwrite previous records', () => {
  storage.set('pogeun.sleepPlan.v1', '{"cycles":6}')
  assert.equal(loadPlan(), null)
  assert.throws(() => addSleepLog('23:00', '06:00', 5, '2024-02-30'), RangeError)
  storage.set('pogeun.sleepLogs', '{')
  assert.throws(() => addSleepLog('23:00', '06:00', 4, '2024-02-29'))
  assert.equal(storage.get('pogeun.sleepLogs'), '{')
  assert.deepEqual(loadSleepLogs(), [])
})

test('disabled storage never indicates success', () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('denied') } })
  assert.equal(loadPlan(), null)
  assert.equal(storePlan(calculateOptions('now', '', 0, now)[0]), false)
  assert.equal(storePlan(null), false)
  assert.deepEqual(loadSleepLogs(), [])
  assert.throws(() => addSleepLog('23:00', '06:30', 3, '2024-03-14'), /denied/)
})
