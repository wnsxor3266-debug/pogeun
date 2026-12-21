import {useEffect,useRef,useState} from 'react'
import {memberToken} from '../backend'
import {recordEvent} from '../experiment.js'
import './NightLab.css'

export default function PlusBeta({owner}:{owner:string}) {
  const [managed,show]=useState<boolean|null>(null)
  const [busy,setBusy]=useState(false)
  const [message,set]=useState('')
  const alive=useRef(true)
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false}},[])
  async function check(action:'status'|'checkout'|'portal') {
    if(busy)return
    setBusy(true)
    try {
      const auth=await memberToken(owner)
      const response=await fetch('/api/membership',{method:'POST',redirect:'error',cache:'no-store',
        headers:{Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify({action})})
      if(!response.ok) throw Error()
      const data=await response.json()
      if(!alive.current || await memberToken(owner)!==auth || !alive.current)return
      if(action==='status' && typeof data.active==='boolean' && typeof data.managed==='boolean') {
        show(data.managed)
        set(data.active?'테스트 구독 이용 중':data.managed?'구독 상태를 확인해 주세요.':'현재 테스트 구독이 없어요.')
        return
      }
      const url=new URL(data.url)
      if(action==='status'||url.origin!==(action==='portal'?'https://billing.stripe.com':'https://checkout.stripe.com'))throw Error()
      if(action==='checkout')recordEvent('plus')
      window.location.assign(url.href)
    }catch{show(null);set('테스트 결제 서버에 연결할 수 없어요. 실제 결제는 지원하지 않아요.')}
    finally{if(alive.current)setBusy(false)}
  }
  return <details className="night-lab">
    <summary>포근 플러스 · 결제 테스트</summary>
    <p>Stripe 시험 환경용입니다. 상태를 확인하면 계정 식별자로 테스트 구독을 조회해요. 수면 정보는 전송하지 않아요. 실제 카드 정보는 입력하지 마세요.</p>
    <p role="status">{message}</p>
    <button disabled={busy} onClick={()=>check(managed===null?'status':managed?'portal':'checkout')}>
      {busy?'확인 중…':managed===null?'테스트 구독 확인':managed?'관리 및 해지':'테스트 결제 화면 열기'}
    </button>
  </details>
}
