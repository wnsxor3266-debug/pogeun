const day = 86400000
function index(date) {
  const time = Date.parse(date+'T00:00:00Z')
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0,10)!==date) throw Error('date')
  return time/day
}
function average(values) {
  return values.length ? Math.round(values.reduce((a,b)=>a+b,0)/values.length) : null
}
function minutes(clock) {
  const [h,m] = clock.split(':').map(Number)
  return h*60+m
}
function summary(rows) {
  const wakes = rows.map(row=>minutes(row.wakeTime)).sort((a,b)=>a-b)
  let gap = 0
  for (let i=0;i<wakes.length;i++) gap=Math.max(gap,(wakes[i+1] ?? wakes[0]+1440)-wakes[i])
  return {count:rows.length, average:average(rows.map(r=>r.durationMinutes)),
    rested:rows.filter(r=>r.quality>=4).length,
    spread:wakes.length>=2 ? 1440-gap : null}
}

// Kernel regression: smooth self-ratings around each candidate and shrink sparse scores
// toward the user's average. Only train on recent 7–9 hour nights with enough variation.
export function weeklyCoach(logs, today) {
  const end = index(today)
  const unique = new Map()
  for (const row of logs) {
    const age=end-index(row.date)
    if (age>=0 && age<28) unique.set(age,row)
  }
  const period=(from,to)=>Array.from(unique).filter(([age])=>age>=from && age<to).map(([,r])=>r)
  const week=summary(period(0,7)), previous=summary(period(7,14))
  const train=period(0,28).filter(r=>r.durationMinutes>=420 && r.durationMinutes<=540)
  const delta=week.count>=3 && previous.count>=3 ? week.average-previous.average : null
  let target=480, personal=false
  if (train.length>=7 && new Set(train.map(r=>r.quality)).size>=2) {
    const prior=train.reduce((a,r)=>a+r.quality,0)/train.length
    let best=prior+0.05
    for (let t=420;t<=540;t+=5) {
      let weight=0, sum=0
      for (const r of train) {
        const w=Math.exp(-0.5*((r.durationMinutes-t)/20)**2)
        weight+=w
        sum+=w*r.quality
      }
      const prediction=(sum+prior*3)/(weight+3)
      if (weight>=2 && prediction>best) {best=prediction; target=t; personal=true}
    }
  }
  let tip='내일 아침에도 일어난 시각과 개운함을 함께 남겨 보세요.'
  if (week.count>=3) {
    if (week.average<420) tip='이번 주 평균이 7시간 미만이에요. 오늘은 15분 먼저 누워 보는 건 어떨까요?'
    else if (week.spread>90) tip='기상 시각의 차이가 커요. 일정이 허락하면 내일도 비슷한 시간에 일어나 보세요.'
    else if (week.rested*2<week.count) tip='개운한 날이 절반 미만이에요. 이번 주는 방의 빛이나 소음 중 한 가지만 바꿔 보세요.'
    else tip='개운하다고 기록한 날이 절반 이상이에요. 오늘도 비슷한 시간을 확보해 보세요.'
  }
  return {week,previous,delta,target,personal,trainingDays:train.length,tip}
}
