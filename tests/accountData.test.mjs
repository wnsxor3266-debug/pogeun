import assert from 'node:assert/strict'
import test from 'node:test'
import { importGuestData, packPlan, parseAccountRow, unpackPlan } from '../src/accountData.ts'
import { calculateOptions } from '../src/remSleep.ts'

const log = {
  date: '2024-02-29', bedTime: '23:30', wakeTime: '07:00',
  quality: 4, durationMinutes: 450, score: 94,
}
const plan = { bedtime: Date.parse('2024-02-28T23:15:00+09:00'), latency: 15, cycles: 5 }
const row = {
  logs: [log], plan, revision: 3, consent_version: 'v1',
  consent_at: '2024-02-28T22:58:10.123456+09:00', updated_at: '2024-02-29T00:00:00Z',
}

test('account rows expose only allowed fields, without retaining references to raw objects', () => {
  const source = {
    ...row, user_id: 'private', email: 'private', token: 'private',
    logs: [{ ...log, user_id: 'private', note: 'private' }],
    plan: { ...plan, source: 'private' },
  }
  const data = parseAccountRow(source)
  assert.deepEqual(data, row)
  data.logs[0].quality = 1
  data.plan.latency = 42
  assert.equal(source.logs[0].quality, 4)
  assert.equal(source.plan.latency, 15)
  assert.deepEqual(parseAccountRow({ ...row, logs: [], plan: null }), { ...row, logs: [], plan: null })
})

test('invalid account metadata and ambiguous timestamps fail without exposing the input', () => {
  for (const invalid of [
    null, [], 'private', {}, { ...row, revision: '1' }, { ...row, revision: 0.5 },
    { ...row, revision: -1 }, { ...row, revision: Number.MAX_SAFE_INTEGER + 1 },
    { ...row, consent_version: '  ' }, { ...row, consent_version: 1 },
    { ...row, consent_at: '2024-02-30T00:00:00Z' }, { ...row, consent_at: 'private' },
    { ...row, updated_at: '2024-02-29T01:00:00' }, { ...row, updated_at: '2024-02-29T24:00:00Z' },
    { ...row, logs: null }, { ...row, logs: [null] }, { ...row, plan: undefined },
  ]) {
    assert.throws(() => parseAccountRow(invalid), { name: 'TypeError', message: 'Invalid sleep account data' })
  }
})

test('logs require unique real calendar days, 24-hour times and bounded integers', () => {
  for (const invalid of [
    { date: '2023-02-29' }, { date: '2024-13-01' }, { date: '2024-04-31' },
    { date: '2024-2-09' }, { date: ['2024-02-29'] }, { date: '2024-02-29T00:00:00Z' },
    { bedTime: '7:00' }, { wakeTime: '24:00' }, { wakeTime: '03:60' }, { bedTime: ['20:30'] },
    { score: -1 }, { score: 101 }, { score: 99.5 }, { quality: 0 }, { quality: 6 }, { quality: '4' },
    { durationMinutes: 0 }, { durationMinutes: 1441 }, { durationMinutes: 1.3 },
  ]) {
    const logs = [{ ...log, ...invalid }]
    assert.throws(() => parseAccountRow({ ...row, logs }), TypeError)
    assert.throws(() => importGuestData(row, { logs, plan: null }), TypeError)
  }
  assert.throws(() => parseAccountRow({ ...row, logs: [log, { ...log, score: 20 }] }), TypeError)
  assert.throws(() => parseAccountRow({ ...row, logs: Array(1) }), TypeError)
})

test('explicit guest import fills missing dates, preserves cloud conflicts and strips metadata', () => {
  const first = { ...log, date: '2024-02-28' }
  const last = { ...log, date: '2024-03-01' }
  const current = { ...row, logs: [{ ...log, hidden: 1 }], plan: { ...plan, hidden: 2 } }
  const guest = {
    id: 'private',
    logs: [{ ...last, note: 'private' }, { ...log, score: 100, quality: 5 }, first],
    plan: { ...plan, cycles: 4, tracking: 'private' },
  }
  const snapshot = structuredClone([current, guest])
  const merged = importGuestData(current, guest)
  assert.deepEqual(merged, { logs: [first, log, last], plan })
  assert.deepEqual(importGuestData(merged, guest), merged)
  assert.deepEqual(importGuestData({ logs: [], plan: null }, guest).plan, { ...plan, cycles: 4 })
  assert.deepEqual(importGuestData({ logs: [], plan: null }, { logs: [], plan: null }), { logs: [], plan: null })
  merged.logs[0].quality = 1
  merged.logs[1].quality = 1
  merged.plan.latency = 0
  assert.deepEqual([current, guest], snapshot)
})

test('calendar keys and elapsed minutes survive a skipped local day and DST, without aliasing Date objects', () => {
  const previous = process.env.TZ
  try {
    process.env.TZ = 'Pacific/Apia'
    const skipped = { ...log, date: '2011-12-30' }
    assert.deepEqual(parseAccountRow({ ...row, logs: [skipped] }).logs, [skipped])
    process.env.TZ = 'America/New_York'
    for (const latency of [0, 15, 120]) {
      for (const option of calculateOptions('now', '', latency, new Date('2026-03-08T00:40:53-05:00'))) {
        const packed = packPlan({ ...option, private: true })
        assert.deepEqual(packed, { bedtime: option.bedtime.getTime(), latency, cycles: option.cycles })
        const copy = unpackPlan({ ...packed, private: true })
        assert.deepEqual(copy, option)
        copy.bedtime.setTime(0)
        copy.onset.setTime(0)
        copy.wake.setTime(0)
        assert.deepEqual(unpackPlan(packed), option)
      }
    }
  } finally {
    if (previous === undefined) delete process.env.TZ
    else process.env.TZ = previous
  }
})

test('a cleared plan is distinct from malformed, inconsistent or unrepresentable plans', () => {
  assert.equal(packPlan(null), null)
  assert.equal(unpackPlan(null), null)
  for (const invalid of [
    undefined, {}, { ...plan, latency: 121 }, { ...plan, latency: -1 }, { ...plan, latency: 1.5 },
    { ...plan, cycles: 2 }, { ...plan, cycles: 7 }, { ...plan, cycles: '5' },
    { ...plan, bedtime: Number.NaN }, { ...plan, bedtime: 8_640_000_000_000_000 },
    { ...plan, bedtime: -8_640_000_000_000_001 },
  ]) {
    assert.throws(() => unpackPlan(invalid), TypeError)
    assert.throws(() => parseAccountRow({ ...row, plan: invalid }), TypeError)
  }
  const original = unpackPlan(plan)
  for (const invalid of [
    { bedtime: new Date(NaN) }, { onset: new Date(plan.bedtime + 1) }, { wake: new Date(0) },
    { durationMinutes: 1 }, { cycles: 6 }, { recommended: false },
  ]) {
    assert.throws(() => packPlan({ ...original, ...invalid }), TypeError)
  }
})
