type EventName='report'|'sensor'|'alarm'|'plus'|'product'|'home'
type Counts=Record<EventName,number>
export function recordEvent(name:EventName):void
export function counts():Counts|null
export function optIn(enabled:boolean):void
export function increment(counts:Partial<Counts>,name:EventName):Counts
export function sourceSummary(cost:number,visitors:number,trials:number,paid:number,netPerSale:number):Record<'activation'|'conversion'|'acquisition'|'roi',number|null>
export const events:EventName[]
