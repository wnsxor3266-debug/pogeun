// Input is aggregate JSON from a single reporting period. No user IDs or device records.
import {readFileSync} from 'node:fs'
import {sourceSummary} from '../src/experiment.js'
const rows=JSON.parse(readFileSync(process.argv[2]||0,'utf8'))
const channels=['instagram','meta','youtube','tiktok','naver','google','web']
const columns=['cost','visitors','trials','paid','net']
const seen=new Set()
if(!Array.isArray(rows)||!rows.length)throw Error('채널별 집계 배열이 필요합니다.')
for(const row of rows){
  if(!channels.includes(row.channel)||seen.has(row.channel)||
     Object.keys(row).some(key=>key!=='channel'&&!columns.includes(key))||
     columns.some(key=>!Number.isSafeInteger(row[key])||row[key]<0)||
     (row.paid===0&&row.net!==0))throw Error('채널명·집계값·중복 여부를 확인하세요.')
  seen.add(row.channel)
}
const total={channel:'total'}
for(const key of columns)total[key]=rows.reduce((sum,row)=>sum+row[key],0)
const percent=value=>value===null?'—':(100*value).toFixed(1)+'%'
const report=[...rows,total].map(({channel,cost,visitors,trials,paid,net})=>{
  const {activation,conversion,acquisition}=sourceSummary(cost,visitors,trials,paid,0)
  if(!Number.isSafeInteger(net))throw Error('집계 금액 초과')
  return {채널:channel,광고비:cost,방문:visitors,체험:trials,유료:paid,광고전기여이익:net,
    체험률:percent(activation),유료전환율:percent(conversion),유료획득비:acquisition===null?'—':Math.round(acquisition),
    광고차감후:net-cost,광고ROI:percent(cost?(net-cost)/cost:null)}
})
console.table(report)
