// Keep a foreground read from racing a write, sign-out or a second resume.
export function observeSync({read, accept, fail, busy, target, page}) {
  let turn = 0
  async function resume() {
    if (page.visibilityState !== 'visible' || busy()) return
    const request = ++turn
    const valid = () => request === turn && page.visibilityState === 'visible' && !busy()
    try {
      const next = await read()
      if (valid()) accept(next)
    } catch (error) {
      if (valid()) fail(error)
    }
  }
  page.addEventListener('visibilitychange', resume)
  target.addEventListener('online', resume)
  target.addEventListener('pageshow', resume)
  return () => {
    turn++
    page.removeEventListener('visibilitychange', resume)
    target.removeEventListener('online', resume)
    target.removeEventListener('pageshow', resume)
  }
}
