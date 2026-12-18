import { parseSleepData, unpackPlan, type SleepData } from './accountData.ts'

function dateTime(value: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  const year = value.getFullYear()
  if (year < 1 || year > 9999) throw new RangeError('Invalid plan year')
  return String(year).padStart(4, '0') + '-' + pad(value.getMonth() + 1) + '-' + pad(value.getDate())
    + ' ' + pad(value.getHours()) + ':' + pad(value.getMinutes())
}

// Whitelist all fields, including those read from browser storage. Never put
// arbitrary text, account identifiers or raw storage values in a spreadsheet.
export function sleepExport(input: SleepData, format: 'csv' | 'json') {
  const data = parseSleepData(input)
  data.logs.sort((a, b) => a.date.localeCompare(b.date))
  if (!data.logs.length && !data.plan) throw new RangeError('No sleep data')
  if (format === 'json') {
    return JSON.stringify({ version: 1, ...data }, null, 2)
  }
  const rows = [
    ['구분', '일어난 날', '잠든 시각', '일어난 시각', '수면 시간(분)', '수면의 질(1~5)', '점수(0~100)',
      '계획 취침 일시', '예상 입면 일시', '예상 기상 일시', '잠들기까지(분)', '주기 수'],
    ...data.logs.map(log => [
      '기록', log.date, log.bedTime, log.wakeTime, log.durationMinutes, log.quality, log.score, '', '', '', '', '',
    ]),
  ]
  const plan = unpackPlan(data.plan)
  if (plan && data.plan) {
    rows.push(['계획', '', '', '', '', '', '', dateTime(plan.bedtime), dateTime(plan.onset), dateTime(plan.wake),
      data.plan.latency, plan.cycles])
  }
  return '\ufeff' + rows.map(row => row.join(',')).join('\r\n') + '\r\n'
}
