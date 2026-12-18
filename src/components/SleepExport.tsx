import { useEffect, useRef, useState } from 'react'
import { Download, FileSpreadsheet } from 'lucide-react'
import { getTodayDate } from '../sleepLog'
import { sleepExport } from '../sleepExport'
import type { SleepStore } from '../useSleepStore'
import Sheet from './Sheet'

function ExportSheet({store, close}: { store: SleepStore; close: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  async function download(format: 'json' | 'csv') {
    setBusy(true)
    setError(false)
    try {
      const data = await store.exportSnapshot()
      if (!active.current) return
      const blob = new Blob([sleepExport(data, format)], {
        type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json',
      })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = '포근_수면기록_' + getTodayDate() + '.' + format
      document.body.append(link)
      try { link.click() } finally {
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      }
      close()
    } catch {
      if (active.current) {
        setError(true)
        setBusy(false)
      }
    }
  }
  return <Sheet title="내 기록 내려받기" onClose={close}>
    <p className="sheet-note">
      {store.synced ? '내 계정에' : '이 브라우저에'} 저장된 {[
        store.logs.length ? '수면 기록 ' + store.logs.length + '일치' : '',
        store.plan ? '최근 계획 1개' : '',
      ].filter(Boolean).join(' 및 ')}를 파일로 만들어요. 이메일과 로그인 정보는 포함하지 않아요.
    </p>
    <p className="sheet-note">수면 정보가 담긴 파일은 내 기기에만 저장해 주세요. 탈퇴해도 내려받은 파일은 남아요.</p>
    {error && <p role="alert">기록이 변경됐거나 연결을 확인할 수 없어요. 새로고침하고 다시 시도해 주세요.</p>}
    <button className="gold-action" disabled={busy} onClick={() => void download('csv')}>
      <FileSpreadsheet size={19} aria-hidden />엑셀용 CSV 저장
    </button>
    <button className="quiet-action" disabled={busy} onClick={() => void download('json')}>JSON 파일 저장</button>
  </Sheet>
}

export default function SleepExport({store}: {store: SleepStore}) {
  const [open, setOpen] = useState(false)
  if (!store.logs.length && !store.plan) return null
  return <>
    <button className="sl-export" type="button" disabled={store.pending} aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Download size={17} aria-hidden /> 내 기록 내려받기
    </button>
    {open && <ExportSheet store={store} close={() => setOpen(false)} />}
  </>
}
