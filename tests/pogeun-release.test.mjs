import {observeSync} from '../src/resumeSync.js'
import {heartRate,connectHeart,nextWake,wakeWindow,ringAt} from '../src/wakeWindow.js'
import {weeklyCoach} from '../src/weeklyCoach.js'
import {activeSubscription,onRequestPost} from '../functions/api/membership.js'
import {increment,sourceSummary} from '../src/experiment.js'
import {approvedListings} from '../src/brandShop.js'

export async function verifyFeatures(){
  let count=0
  function check(ok,name){if(!ok)throw Error(name);count++}
  function rejects(fn,name){let failed=false;try{fn()}catch{failed=true}check(failed,name)}
  const listeners={}
  const bus={visibilityState:'visible',addEventListener:(k,f)=>{listeners[k]=f},removeEventListener:k=>{delete listeners[k]}}
  let blocked=false, received=0
  const wait=[]
  const dispose=observeSync({target:bus,page:bus,busy:()=>blocked,
    read:()=>new Promise(resolve=>wait.push(resolve)),accept:n=>{received=n},fail:()=>{received=-1}})
  bus.visibilityState='hidden'
  await listeners.online()
  check(!wait.length,'hidden')
  bus.visibilityState='visible'
  const a=listeners.online(), b=listeners.pageshow()
  wait[1](2);await b;wait[0](1);await a
  check(received===2,'out of order')
  const c=listeners.online();blocked=true;wait[2](3);await c
  check(received===2,'write lock')
  blocked=false
  const d=listeners.online();dispose();wait[3](4);await d
  check(received===2 && !Object.keys(listeners).length,'unmounted')
  const view=(...bytes)=>new DataView(Uint8Array.from(bytes).buffer)
  check(heartRate(view(0,66))===66,'8 bit')
  check(heartRate(view(7,102,0))===102,'16 bit')
  check(heartRate(view(1,100))===null,'truncated')
  check(heartRate(view(4,72))===null,'contact')
  check(heartRate(view(0,0))===null,'invalid rate')
  let sample,stopped=false
  const device={...bus,gatt:{connect:async()=>({getPrimaryService:async()=>({getCharacteristic:async()=>({...bus,startNotifications:async()=>{}})})}),disconnect:()=>{stopped=true}}}
  const stop=await connectHeart({requestDevice:async()=>device},v=>{sample=v},()=>{})
  listeners.characteristicvaluechanged({target:{value:view(0,72)}})
  check(sample===72,'notification')
  stop();check(stopped&&!Object.keys(listeners).length,'disconnect cleanup')
  const minute=60000,now=+new Date(2026,0,3,23,30)
  check(new Date(nextWake('07:30',now)).getDate()===4,'tomorrow')
  rejects(()=>nextWake('24:00',now),'clock range')
  check(wakeWindow(0,510*minute,480,20).wake===495*minute,'personal target')
  check(wakeWindow(0,600*minute,480,20).wake===580*minute,'earliest')
  check(wakeWindow(0,400*minute,480,20).short,'short')
  check(wakeWindow(0,400*minute,480,20).wake===400*minute,'deadline')
  check(wakeWindow(0,510*minute,480,0).wake===510*minute,'no early')
  rejects(()=>wakeWindow(0,500*minute,480,31),'bounded')
  let tick,t=0,rings=0
  const timer={setInterval:f=>{tick=f;return 1},clearInterval:()=>{}}
  ringAt(5,()=>t,()=>rings++,timer)
  tick();check(!rings,'not early')
  t=6;tick();tick();check(rings===1,'once')
  ringAt(5,()=>t,()=>rings++,timer)();tick();check(rings===1,'cancel')
  const end='2026-01-20'
  const empty=weeklyCoach([],end)
  check(empty.target===480&&!empty.personal&&empty.week.average===null,'cold start')
  const logs=Array.from({length:14},(_,i)=>({date:'2026-01-'+String(20-i).padStart(2,'0'),quality:i<7?5:2,durationMinutes:i<7?510:440,wakeTime:i%2?'23:55':'00:05'}))
  const result=weeklyCoach([...logs,logs[0],{...logs[0],date:'2026-01-22'}],end)
  check(result.week.count===7&&result.trainingDays===14,'date dedup')
  check(result.week.spread===10,'midnight')
  check(result.delta===70&&result.week.rested===7,'compare weeks')
  check(result.personal&&result.target>=500,'learn from rating')
  check(!weeklyCoach(logs.slice(0,7),end).personal,'constant')
  const sub={status:'active',items:{data:[{price:{id:'price_beta'}}]}}
  check(activeSubscription([sub],'price_beta')===sub,'entitlement')
  check(!activeSubscription([sub],'price_other'),'wrong plan')
  check(!activeSubscription([{...sub,status:'canceled'}],'price_beta'),'canceled')
  check(activeSubscription([{...sub,status:'past_due'}],'price_beta').status==='past_due','avoid duplicate subscription')
  check((await onRequestPost({request:{},env:{STRIPE_TEST_KEY:'sk_live_block'}})).status===503,'live disabled')
  const counts=increment({email:'forbidden',alarm:-1},'alarm')
  check(!('email' in counts)&&counts.alarm===1,'counts allowlist')
  check(sourceSummary(10000,100,20,2,7000).roi===0.4,'roi')
  check(sourceSummary(0,0,0,0,0).roi===null,'no spend')
  rejects(()=>sourceSummary(1,2,3,1,1),'inconsistent funnel')
  const item={name:'test',approved:true,id:'123',won:10000}
  check(!approvedListings([item],'../redirect').length,'seller restriction')
  check(!approvedListings([{...item,approved:false}],'shop').length,'not approved')
  check(approvedListings([item,item],'shop').length===1,'unique')
  check(approvedListings([item],'shop')[0].url==='https://smartstore.naver.com/shop/products/123','link')
  return count
}

console.log('Pogeun feature assertions passed:',await verifyFeatures())
