// Optional device-local funnel. Never record identifiers, timestamps, page URLs or diary data.
export const events = ['report','sensor','alarm','plus','product','home']
export function increment(counts, name) {
  const next={}
  for (const key of events) {
    const value=counts?.[key]
    const n=Number.isSafeInteger(value) && value>=0 ? value : 0
    next[key]=Math.min(999999,n+Number(key===name))
  }
  return next
}
const key='pogeun.beta.counts.1'
export function counts() {
  try {
    const stored=localStorage.getItem(key)
    return stored ? increment(JSON.parse(stored),'') : null
  } catch { return null }
}
export function optIn(enabled) {
  if (enabled) localStorage.setItem(key,JSON.stringify(increment({},'')))
  else localStorage.removeItem(key)
}
export function recordEvent(name) {
  const old=counts()
  if (old) {
    try {localStorage.setItem(key,JSON.stringify(increment(old,name)))} catch { /* optional */ }
  }
}
export function sourceSummary(cost, visitors, trials, paid, netPerSale) {
  if (![cost,visitors,trials,paid,netPerSale].every(n=>Number.isSafeInteger(n)&&n>=0)
    || paid>trials || trials>visitors || !Number.isSafeInteger(paid*netPerSale)) throw Error('funnel')
  return {activation:visitors?trials/visitors:null,conversion:trials?paid/trials:null,
    acquisition:paid?cost/paid:null,roi:cost?(paid*netPerSale-cost)/cost:null}
}
