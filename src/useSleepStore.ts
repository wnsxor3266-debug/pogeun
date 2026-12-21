import { observeSync } from './resumeSync.js'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { PlanOption } from './remSleep'
import { loadPlan, storePlan } from './sleepPlan'
import { addSleepLog, buildSleepLog, deleteSleepLog, loadSleepLogs } from './sleepLog'
import { importGuestData, packPlan, unpackPlan, parseAccountRow, type SleepData } from './accountData'
import { memberToken, requireBackend } from './backend'
import { useAccount } from './account'

const CONSENT_VERSION = 'v1'
const readFailure = '서버 기록을 불러오지 못했어요. 연결 상태를 확인한 후 다시 시도해 주세요.'
const saveFailure = '변경 사항을 저장하지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.'
const storageFailure = '이 브라우저의 저장 권한과 남은 공간을 확인해 주세요.'
const conflict = '다른 기기에서 기록이 바뀌었어요. 최신 기록을 불러온 뒤 다시 시도해 주세요.'
const sessionFailure = '로그인 상태를 확인할 수 없어요. 내 계정에서 로그아웃한 후 다시 로그인해 주세요.'

function guest(): SleepData {
  return {logs: loadSleepLogs(), plan: packPlan(loadPlan())}
}
type Snapshot = {
  owner: string | null
  data: SleepData
  revision: number
  updatedAt?: string
}

async function readCloud(owner: string): Promise<Snapshot> {
  const bearer = await memberToken(owner)
  // Empty is a device-only account only after the server verified this session.
  const {data, error, status} = await requireBackend().rpc('read_sleep_account')
    .setHeader('Authorization', bearer).maybeSingle()
  if (error?.code === '42501' || status === 401) throw new Error(sessionFailure)
  if (error) throw new Error(readFailure)
  if (!data) return { owner, revision: 0, data: guest() }
  if (typeof data !== 'object' || !('user_id' in data) || data.user_id !== owner) throw new Error(readFailure)
  const row = parseAccountRow(data)
  if (row.consent_version !== CONSENT_VERSION || row.revision < 1) throw new Error(readFailure)
  return {owner, data: {logs: row.logs, plan: row.plan}, revision: row.revision, updatedAt: row.updated_at}
}

export function useSleepStore() {
  const {user, loading, recovery} = useAccount()
  const owner = recovery ? null : user?.id ?? null
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [issue, setIssue] = useState('')
  const [pending, setPending] = useState(false)
  const generation = useRef(0)
  const lock = useRef(false)
  const current = snapshot?.owner === owner && !loading ? snapshot : null
  const synced = Boolean(current?.revision)

  const refresh = useCallback(async () => {
    if (loading || lock.current) return
    const id = ++generation.current
    setIssue('')
    setSnapshot(null)
    try {
      const next = owner ? await readCloud(owner) : {owner, data: guest(), revision: 0}
      if (id === generation.current) setSnapshot(next)
    } catch (error) {
      if (id === generation.current) {
        setIssue(error instanceof Error && error.message === sessionFailure ? sessionFailure : readFailure)
      }
    }
  }, [owner, loading])

  useEffect(() => {
    lock.current = false
    setPending(false)
    void refresh()
    const requests = generation
    return () => { requests.current++ }
  }, [refresh])

  const writeCycle = useRef(0)
  useEffect(() => {
    if (!owner || !current || !synced || issue || pending) return
    const epoch = generation.current
    const writes = writeCycle.current
    return observeSync({
      target: window, page: document,
      busy: () => lock.current || generation.current !== epoch || writes !== writeCycle.current,
      read: () => readCloud(owner),
      accept: (next: Snapshot) => {
        if (next.owner !== owner || next.revision === current.revision) return
        // Never import guest data when consent is withdrawn on another device.
        if (!next.revision) {
          setSnapshot(next)
          setIssue('다른 기기에서 동기화를 껐어요. 최신 상태를 확인해 주세요.')
          return
        }
        setSnapshot(next)
      },
      fail: (error: unknown) => {
        if (error instanceof Error && error.message === sessionFailure) {
          setSnapshot(null)
          setIssue(sessionFailure)
        } else setIssue(readFailure)
      },
    })
  }, [current, owner, synced, issue, pending])

  // Only guest data uses browser storage. A confirmed server write is required
  // before a cloud change appears in this tab or a success message is shown.
  useEffect(() => {
    if (synced || !current) return
    const changed = (event: StorageEvent) => {
      if (!event.key || event.key === 'pogeun.sleepLogs' || event.key === 'pogeun.sleepPlan.v1') {
        setSnapshot({owner, revision: 0, data: guest()})
      }
    }
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [current, owner, synced])

  async function write(data: SleepData | null) {
    if (!owner || !current || issue || lock.current) throw new Error(issue || saveFailure)
    const id = generation.current
    writeCycle.current++
    lock.current = true
    setPending(true)
    try {
      const bearer = await memberToken(owner)
      if (id !== generation.current) throw new Error(saveFailure)
      const client = requireBackend()
      const request = data
        ? client.rpc('save_sleep_account', {
          p_revision: current.revision, p_consent_version: CONSENT_VERSION, p_logs: data.logs, p_plan: data.plan,
        })
        : client.rpc('erase_sleep_account', {p_revision: current.revision})
      const result = await request.setHeader('Authorization', bearer)
      if (id !== generation.current) throw new Error(saveFailure)
      if (result.error) {
        if (result.error.code === '40001') {
          setIssue(conflict)
          throw new Error(conflict)
        }
        if (result.error.code === '42501' || result.status === 401) {
          setIssue(sessionFailure)
          throw new Error(sessionFailure)
        }
        throw new Error(saveFailure)
      }
      if (data && (!Number.isInteger(result.data) || result.data < 1)) throw new Error(saveFailure)
      setSnapshot(data
        ? {owner, data, revision: result.data, updatedAt: new Date().toISOString()}
        : {owner, data: guest(), revision: 0})
    } finally {
      if (id === generation.current) {
        lock.current = false
        setPending(false)
      }
    }
  }

  function device(action: () => void) {
    if (!current || synced || issue) throw new Error(readFailure)
    try {
      action()
      setSnapshot({...current, data: guest()})
    } catch { throw new Error(storageFailure) }
  }

  const logs = current?.data.logs ?? []
  const plan = unpackPlan(current?.data.plan ?? null)
  return {
    owner, synced, logs, plan, issue, pending, ready: Boolean(current),
    updatedAt: current?.updatedAt, refresh,
    async exportSnapshot() {
      if (!current || issue || lock.current) throw new Error(readFailure)
      const id = generation.current
      // Never export a stale account after revocation, or replace the selection
      // with guest data if another device has just withdrawn consent.
      if (synced && owner) {
        const snapshot = await readCloud(owner)
        if (generation.current !== id || lock.current || snapshot.revision !== current.revision) {
          throw new Error(conflict)
        }
        await memberToken(owner)
        if (generation.current !== id) throw new Error(sessionFailure)
        return snapshot.data
      }
      if (JSON.stringify(guest()) !== JSON.stringify(current.data)) throw new Error(conflict)
      return current.data
    },
    async enable() {
      if (synced) throw new Error(conflict)
      await write({logs: [], plan: null})
    },
    async importDevice(confirmed: SleepData) {
      if (!current || !synced) throw new Error(saveFailure)
      await write(importGuestData(current.data, confirmed))
    },
    async erase() {
      if (!synced) throw new Error(saveFailure)
      await write(null)
    },
    async savePlan(next: PlanOption | null) {
      if (current && synced) await write({...current.data, plan: packPlan(next)})
      else device(() => { if (!storePlan(next)) throw new Error(storageFailure) })
    },
    async saveLog(bed: string, wake: string, quality: number, date: string) {
      if (current && synced) {
        const entry = buildSleepLog(bed, wake, quality, date)
        const next = [...logs.filter(log => log.date !== date), entry].sort((a,b) => a.date.localeCompare(b.date))
        await write({...current.data, logs: next})
      } else device(() => addSleepLog(bed, wake, quality, date))
    },
    async removeLog(date: string) {
      if (current && synced) await write({...current.data, logs: logs.filter(log => log.date !== date)})
      else device(() => deleteSleepLog(date))
    },
  }
}

export type SleepStore = ReturnType<typeof useSleepStore>
