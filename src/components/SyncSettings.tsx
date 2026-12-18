import { useState } from 'react'
import { ArrowRight, CloudCheck, CloudMoon, RefreshCw, Upload } from 'lucide-react'
import type { SleepStore } from '../useSleepStore'
import { packPlan, type SleepData } from '../accountData'
import { loadSleepLogs } from '../sleepLog'
import { loadPlan } from '../sleepPlan'
import Sheet from './Sheet'
import './SyncSettings.css'

export function LoadStatus({store}: {store: SleepStore}) {
  if (!store.issue && store.ready) return null
  return <div className="sync-alert" role="status">
    <p>{store.issue || '저장 상태를 확인하고 있어요.'}</p>
    {store.issue && <button type="button" onClick={() => void store.refresh()} disabled={store.pending}>
      <RefreshCw size={16} />최신 기록 불러오기</button>}
  </div>
}

export default function SyncSettings({store}: {store: SleepStore}) {
  const [checked, setChecked] = useState(false)
  const [confirm, setConfirm] = useState<SleepData | 'erase' | null>(null)
  const [error, setError] = useState(false)
  const [notice, setNotice] = useState('')
  const { synced, pending, logs, plan } = store
  if (!store.ready || store.issue) return <LoadStatus store={store} />
  const dates = new Set(logs.map(row => row.date))
  // Keep the exact selection shown when the dialog opens. A second tab may
  // edit the device records before the confirmation button is pressed.
  const selection = confirm && confirm !== 'erase' ? confirm : {
    logs: synced ? loadSleepLogs().filter(row => !dates.has(row.date)) : [],
    plan: synced && !plan ? packPlan(loadPlan()) : null,
  }
  const count = selection.logs.length
  const hasPlan = Boolean(selection.plan)
  function close() {
    if (!pending) { setConfirm(null); setError(false) }
  }
  async function run(action: () => Promise<void>, message: string) {
    setError(false)
    setNotice('')
    try {
      await action()
      setConfirm(null)
      setChecked(false)
      setNotice(message)
    } catch { setError(true) }
  }
  const warning = error && <p className="ac-error" role="alert">처리하지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.</p>
  return <section className="sync-settings">
    <h2>{synced ? <CloudCheck /> : <CloudMoon />}수면 기록 동기화<span>{synced ? '사용 중' : '꺼짐'}</span></h2>
    {synced ? <>
      <div className="sync-counts">
        <div>저장한 기록<strong>{logs.length}일</strong></div>
        <div>수면 계획<strong>{plan ? '저장됨' : '없음'}</strong></div>
      </div>
      <p>다른 기기에서도 이 계정으로 로그인하면 기록과 최근 계획을 볼 수 있어요. 새로 저장하는 내용은 계정에만 남아요.</p>
      <div className="sync-actions">
        <a href="#log" className="gold-action">수면 기록 보기 <ArrowRight size={18} /></a>
        <button type="button" className="quiet-action" disabled={pending} onClick={() => void store.refresh()}>
          <RefreshCw size={16} />최신 기록 불러오기
        </button>
      </div>
      {Boolean(count || hasPlan) && <button className="sync-import" disabled={pending} onClick={() => setConfirm(selection)}>
        <Upload size={17} />이 기기 기록 가져오기
      </button>}
      <button className="ac-link ac-danger-link" disabled={pending} onClick={() => setConfirm('erase')}>동기화 끄고 서버 기록 삭제</button>
    </> : <>
      <p>지금은 이 브라우저에만 기록돼요. 동기화를 켜면 계정에 새 기록을 저장하고 다른 기기에서도 확인할 수 있어요.</p>
      <div className="sync-consent">
        <h3>수면 정보(민감정보) 수집·이용 동의 (선택)</h3>
        <p>기기 간 동기화를 위해 기록 날짜, 수면·기상 시각, 수면 시간과 질, 점수, 최근 수면 계획과 동의 이력을 저장해요. 동기화를 끄거나 탈퇴할 때 서버 기록을 삭제해요.</p>
        <p>동의하지 않아도 기기에서 계산하고 기록할 수 있어요. 기존 기록은 직접 가져오기를 선택할 때만 복사돼요.</p>
        <label className="ac-check">
          <input type="checkbox" checked={checked} disabled={pending} onChange={e => setChecked(e.target.checked)} />
          수면 정보의 수집·이용과 계정 저장에 동의해요.
        </label>
      </div>
      <button className="gold-action" disabled={pending || !checked} onClick={() => void run(store.enable, '동기화를 켰어요. 기존 기기 기록은 그대로 남아 있어요.')}>동기화 켜기</button>
    </>}
    {notice && <p role="status" className="ac-status">{notice}</p>}
    {!confirm && warning}
    {confirm && <Sheet title={confirm !== 'erase' ? '이 기기 기록 가져오기' : '서버 기록을 삭제할까요?'} onClose={close}>
      {confirm !== 'erase' ? <>
        <p className="sheet-note">이 브라우저에서 {count ? '수면 기록 ' + count + '일치' : ''}{count && hasPlan ? '와 ' : ''}{hasPlan ? '수면 계획 한 개' : ''}를 계정에 복사해요. 내 기록인지 확인해 주세요.</p>
        <p className="sheet-note">같은 날짜의 기록과 기존 계정 계획은 덮어쓰지 않아요. 기기 원본도 그대로 남아요.</p>
        <button className="gold-action" disabled={pending} onClick={() => void run(() => store.importDevice(confirm), '이 기기의 기록을 계정에 복사했어요.')}>내 기록 복사하기</button>
      </> : <>
        <p className="sheet-note">서버에 저장한 수면 기록과 계획이 모두 삭제돼요. 복구할 수 없어요. 계정과 이 기기의 게스트 기록은 남아요.</p>
        <button className="ac-delete" disabled={pending} onClick={() => void run(store.erase, '서버 기록을 삭제하고 동기화를 껐어요.')}>서버 기록 삭제 확인</button>
      </>}
      {warning}
      <button className="quiet-action" disabled={pending} onClick={close}>취소</button>
    </Sheet>}
  </section>
}
