export function heartRate(view:DataView):number|null
export function connectHeart(bluetooth:unknown,sample:(rate:number|null)=>void,disconnected:()=>void):Promise<()=>void>
export function nextWake(clock:string,now:number):number
export function wakeWindow(now:number,deadline:number,targetMinutes:number,earlyMinutes:number,latency?:number):{wake:number;deadline:number;short:boolean}
export function ringAt(wake:number,now:()=>number,ring:()=>void):()=>void
