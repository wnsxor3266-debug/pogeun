import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sleepExport } from '../src/sleepExport.ts'

const log = {
  date: '2025-02-13', bedTime: '23:00', wakeTime: '07:00', durationMinutes: 480,
  quality: 5, score: 100, user_id: 'private', email: 'private',
}
const plan = { bedtime: new Date(2025, 1, 13, 23, 45).getTime(), latency: 15, cycles: 5, note: 'private' }

test('CSV uses UTF-8 BOM, orders nights, and leaves planned times separate from actual sleep', () => {
  const input = { logs: [log, { ...log, date: '2025-02-11' }], plan }
  const csv = sleepExport(input, 'csv')
  assert.ok(csv.startsWith('\ufeff구분,'))
  const rows = csv.trim().split('\r\n')
  assert.deepEqual(rows.map(r => r.split(',').length), [12,12,12,12])
  assert.equal(rows[1], '기록,2025-02-11,23:00,07:00,480,5,100,,,,,')
  assert.equal(rows[3], '계획,,,,,,,2025-02-13 23:45,2025-02-14 00:00,2025-02-14 07:30,15,5')
  assert.equal(input.logs[0].date, log.date)
  assert.doesNotMatch(csv, /private/)
})

test('JSON exports only the selected sleep information', () => {
  const json = sleepExport({token: 'private', logs: [log], plan}, 'json')
  assert.doesNotMatch(json, /private|user_id|token|email/)
  assert.equal(JSON.parse(json).plan.bedtime, plan.bedtime)
  assert.equal(JSON.parse(sleepExport({logs: [], plan}, 'json')).logs.length, 0)
  assert.equal(JSON.parse(sleepExport({logs: [log], plan: null}, 'json')).plan, null)
})

test('exports fail safely on empty input, repeated days and malformed spreadsheet fields', () => {
  for (const logs of [[], [log,log], [{ ...log, date: '=1+2' }], [{ ...log, wakeTime: '07:00,=1' }]]) {
    assert.throws(() => sleepExport({logs, plan: null}, 'csv'))
  }
})
