// Bluetooth SIG Heart Rate Measurement. Ignore samples marked as poor contact.
export function heartRate(view) {
  if (!view || view.byteLength < 2) return null
  const flags = view.getUint8(0)
  if ((flags & 6) === 4 || ((flags & 1) && view.byteLength < 3)) return null
  const bpm = flags & 1 ? view.getUint16(1, true) : view.getUint8(1)
  return bpm >= 20 && bpm <= 250 ? bpm : null
}

export async function connectHeart(bluetooth, sample, disconnected) {
  const device = await bluetooth.requestDevice({filters:[{services:['heart_rate']}]})
  let characteristic
  const change = event => sample(heartRate(event.target.value))
  function stop() {
    device.removeEventListener('gattserverdisconnected', lost)
    characteristic?.removeEventListener('characteristicvaluechanged', change)
    device.gatt?.disconnect()
  }
  function lost() { stop(); disconnected() }
  try {
    const server = await device.gatt.connect()
    device.addEventListener('gattserverdisconnected', lost)
    const service = await server.getPrimaryService('heart_rate')
    characteristic = await service.getCharacteristic('heart_rate_measurement')
    characteristic.addEventListener('characteristicvaluechanged', change)
    await characteristic.startNotifications()
    return stop
  } catch (error) { stop(); throw error }
}

// Resolve the next local wall time. Refuse a missing DST hour.
export function nextWake(clock, now) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) throw Error('clock')
  const [hour, minute] = clock.split(':').map(Number)
  const date = new Date(now)
  date.setHours(hour, minute, 0, 0)
  if (+date <= now) {
    date.setDate(date.getDate()+1)
    date.setHours(hour, minute, 0, 0)
  }
  if (date.getHours() !== hour || date.getMinutes() !== minute) throw Error('clock')
  return +date
}

// Personal target from the diary. Never infer sleep stages from pulse.
export function wakeWindow(now, deadline, targetMinutes, earlyMinutes, latency = 15) {
  if (![now,deadline,targetMinutes,earlyMinutes,latency].every(Number.isSafeInteger)
    || deadline <= now || deadline-now > 26*3600000 || targetMinutes < 420 || targetMinutes > 540
    || earlyMinutes < 0 || earlyMinutes > 30 || latency < 0 || latency > 120) throw Error('window')
  const onset = now + latency*60000
  const earliest = Math.max(deadline - earlyMinutes*60000, onset + 420*60000)
  const wake = Math.min(deadline, Math.max(earliest, onset + targetMinutes*60000))
  return {wake,deadline,short:deadline-onset < 420*60000}
}

export function ringAt(wake, now, ring, timer = globalThis) {
  let active = true
  function tick() {
    if (!active || now() < wake) return
    active = false
    timer.clearInterval(handle)
    ring()
  }
  const handle = timer.setInterval(tick,1000)
  return () => { active = false; timer.clearInterval(handle) }
}
