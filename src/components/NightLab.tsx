import {useEffect, useRef, useState} from 'react'
import type {SleepStore} from '../useSleepStore'
import {getTodayDate} from '../sleepLog'
import {connectHeart, nextWake, ringAt, wakeWindow} from '../wakeWindow.js'
import {weeklyCoach} from '../weeklyCoach.js'
import {counts, optIn, recordEvent} from '../experiment.js'
import './NightLab.css'

function duration(n:number|null) {
  if(n===null) return '기록 대기'
  return Math.floor(n/60)+'시간 '+n%60+'분'
}
function time(n:number) {
  return new Date(n).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})
}

function Sensor() {
  const [status,set]=useState('')
  const [running,run]=useState(false)
  const stop=useRef<()=>void>(()=>{})
  const epoch=useRef(0)
  function end() {
    epoch.current++
    stop.current()
    run(false)
    set('')
  }
  useEffect(()=>()=>{
    epoch.current++
    stop.current()
  },[])
  async function start() {
    const id=++epoch.current
    run(true)
    set('기기를 선택해 주세요.')
    let expiry=0
    try {
      const cleanup=await connectHeart((navigator as any).bluetooth,(bpm:number|null)=>{
        if(id!==epoch.current) return
        clearTimeout(expiry)
        set(bpm ? bpm+' bpm' : '착용 상태를 확인해 주세요.')
        expiry=window.setTimeout(()=>{if(id===epoch.current) set('최근 신호가 없어요.')},15000)
      },()=>{if(id===epoch.current){end();set('연결이 끊겼어요.')}})
      if(id!==epoch.current){clearTimeout(expiry);cleanup();return}
      stop.current=()=>{clearTimeout(expiry);cleanup()}
      set('심박 신호를 기다리고 있어요.')
      recordEvent('sensor')
    } catch {
      if(id===epoch.current){end();set('연결하지 못했어요. 기기의 심박 공유 모드를 확인해 주세요.')}
    }
  }
  return <details onToggle={e=>{if(!e.currentTarget.open)end()}}>
    <summary>심박 센서 연결</summary>
    <p>표준 Bluetooth 심박 공유 기기용이에요. 연결하면 현재 심박수만 표시하고 저장하거나 전송하지 않아요. 수면 단계는 판정하지 않아요.</p>
    {'bluetooth' in navigator ? <button onClick={running?end:start}>{running?'연결 종료':'동의하고 기기 선택'}</button> :
      <p>이 브라우저는 지원하지 않아요. Android Chrome의 HTTPS 페이지에서 확인해 주세요.</p>}
    <p role="status">{status}</p>
  </details>
}

function Wake({target}:{target:number}) {
  const [clock,choose]=useState('07:30')
  const [early,allow]=useState(false)
  const [message,set]=useState('')
  const [active,mark]=useState(false)
  const stop=useRef<()=>void>(()=>{})
  function cancel() {stop.current();mark(false);set('예약을 해제했어요.')}
  useEffect(()=>()=>stop.current(),[])
  async function start() {
    try {
      const now=Date.now()
      const result=wakeWindow(now,nextWake(clock,now),target,early?20:0)
      const audio=new AudioContext()
      let closed=false, timer=()=>{}
      stop.current=()=>{closed=true;timer();void audio.close().catch(()=>{})}
      mark(true)
      await audio.resume()
      if(closed)return
      function chime(at:number,frequency:number) {
        const tone=audio.createOscillator()
        const volume=audio.createGain()
        tone.frequency.value=frequency
        volume.gain.setValueAtTime(0,at)
        volume.gain.linearRampToValueAtTime(0.12,at+0.08)
        volume.gain.exponentialRampToValueAtTime(0.0001,at+0.8)
        tone.connect(volume).connect(audio.destination)
        tone.start(at);tone.stop(at+0.85)
      }
      chime(audio.currentTime,440)
      set(time(result.wake)+' 예정 · '+(result.short?'7시간 확보가 어려워 마감 시각에 맞췄어요.':'짧은 확인음이 들렸는지 확인해 주세요.'))
      recordEvent('alarm')
      timer=ringAt(result.wake,Date.now,()=>{
        set('좋은 아침이에요. 천천히 몸을 일으켜 보세요.')
        if(audio.state==='running') {
          for(let i=0;i<18;i++)chime(audio.currentTime+i,[440,554,659][i%3])
        } else set('소리가 멈춘 상태예요. 기기 기본 알람을 이용해 주세요.')
        const handle=window.setTimeout(()=>{stop.current();mark(false)},19000)
        timer=()=>clearTimeout(handle)
      })
    } catch {stop.current();mark(false);set('기상 시각과 브라우저의 소리 권한을 확인해 주세요.')}
  }
  return <details>
    <summary>기상 시간 맞추기</summary>
    <p>누운 뒤 15분 후 잠든다고 가정해요. 지금부터 이 기록 화면을 켜 둔 동안만 작동해요. 잠금, 화면 이동, 절전 시 울리지 않을 수 있어 기본 알람을 꼭 함께 설정하세요.</p>
    <label>늦어도 일어날 시각 <input type="time" disabled={active} value={clock} onChange={e=>choose(e.target.value)}/></label>
    <label><input type="checkbox" checked={early} disabled={active} onChange={e=>allow(e.target.checked)}/> 목표 수면을 채우면 최대 20분 일찍 깨우기</label>
    <button onClick={active?cancel:start}>{active?'소리 끄기 · 예약 해제':'확인음 듣고 시작'}</button>
    <p role="status">{message}</p>
  </details>
}

function BetaCounts() {
  const [data,show]=useState(counts)
  const [error,setError]=useState(false)
  return <details onToggle={()=>show(counts())}>
    <summary>베타 피드백</summary>
    <p>원하면 이 브라우저에 기능별 횟수만 남길 수 있어요. 자동 전송하지 않아요. 공유 기기에서는 다른 사용자도 볼 수 있어요.</p>
    <label><input type="checkbox" checked={!!data} onChange={e=>{
      try{optIn(e.target.checked);show(counts());setError(false)}catch{setError(true)}
    }}/> 사용 횟수 기록에 동의해요. 해제하면 삭제해요.</label>
    {data && <p>리포트 {data.report} · 심박 {data.sensor} · 기상 {data.alarm} · 구독 {data.plus} · 상품 {data.product} · 홈 {data.home}</p>}
    {error && <p role="alert">브라우저 저장 권한을 확인해 주세요.</p>}
  </details>
}

export default function NightLab({store}:{store:SleepStore}) {
  const report=weeklyCoach(store.logs,getTodayDate())
  const {week,delta}=report
  return <section className="night-lab" aria-label="이번 주 수면">
    <small>최근 7일 · {week.count}일 기록</small>
    <h2>{week.count ? '평균 '+duration(week.average) : '첫 아침을 기록해 보세요'}</h2>
    <p>{report.tip}</p>
    <details onToggle={e=>{if(e.currentTarget.open)recordEvent('report')}}>
      <summary>주간 리포트 · 오늘 목표 {duration(report.target)}</summary>
      <p>개운함 4점 이상 {week.rested}일 · {delta===null?'이번 주와 지난주 각각 3일 이상 기록하면 비교해요.':
        '지난주보다 평균 '+Math.abs(delta)+'분 '+(delta>0?'증가':delta<0?'감소':'차이')}</p>
      <p>{report.personal?'최근 28일 중 7~9시간 잔 '+report.trainingDays+'일의 만족도를 바탕으로 추천했어요.':'개인별 추천에 필요한 기록 차이가 충분하지 않아 성인 기준 8시간으로 시작해요.'} 진단이나 수면 단계 예측은 제공하지 않아요.</p>
    </details>
    <Wake target={report.target}/>
    <Sensor/>
    <details><summary>침실 자동화</summary>
      <p>Home Assistant에서 수면 모드, 재실 상태, 수면 센서와 기상 시각을 직접 연결하세요. 센서가 10분간 잠든 상태를 보내면 소등해요. 아침에는 조명을 밝히고 선택한 커튼만 열어요. 이 화면의 기상 예약과는 별개예요.</p>
      <a href="/pogeun-bedroom.yaml" download onClick={()=>recordEvent('home')}>자동화 설정 파일 받기</a>
    </details>
    <BetaCounts/>
  </section>
}
