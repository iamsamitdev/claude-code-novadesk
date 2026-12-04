import { useCallback, useEffect, useState } from 'react'
import { NewTicketDialog } from '../components/NewTicketDialog'
import { TicketFilters } from '../components/TicketFilters'
import { TicketTable } from '../components/TicketTable'
import { TicketTabs } from '../components/TicketTabs'
import { TicketTopBar } from '../components/TicketTopBar'
import { Toast } from '../components/Toast'
import { getJson, type ContractTier, type Customer, type TicketListItem } from '../lib/api'
import { filterByTab, type TicketTabId } from '../lib/ticket-tabs'

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; items: TicketListItem[] }

const SEARCH_DELAY_MS = 250

const useDebounced = (value: string) => {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [value])
  return debounced
}

export const TicketListPage = () => {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [customers, setCustomers] = useState<Customer[]>([])
  const [search, setSearch] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [tier, setTier] = useState<ContractTier | ''>('')
  const [tab, setTab] = useState<TicketTabId>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [version, setVersion] = useState(0)
  const q = useDebounced(search.trim())

  useEffect(() => {
    const controller = new AbortController()
    getJson<{ items: Customer[] }>('/api/customers', controller.signal)
      .then((data) => setCustomers(data.items))
      // ถ้าโหลดไม่ได้ รายการ Ticket จะแสดง Error อยู่แล้ว และจะลองใหม่เมื่อเปิดฟอร์ม
      .catch(() => undefined)
    return () => controller.abort()
  }, [dialogOpen])

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ q, customerId, tier })
    getJson<{ items: TicketListItem[] }>(`/api/tickets?${params}`, controller.signal)
      .then((data) => setState({ kind: 'ready', items: data.items }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const message = error instanceof Error ? error.message : 'โหลดรายการ Ticket ไม่สำเร็จ'
        setState({ kind: 'error', message })
      })
    return () => controller.abort()
  }, [q, customerId, tier, version])

  const clearToast = useCallback(() => setToast(''), [])

  const clearFilters = () => {
    setSearch('')
    setCustomerId('')
    setTier('')
    setTab('all')
  }

  const items = state.kind === 'ready' ? state.items : []
  const visible = filterByTab(items, tab)
  const contractCount = new Set(items.map((t) => t.contract.id)).size
  const filtered = Boolean(q || customerId || tier || tab !== 'all')

  return (
    <>
      <TicketTopBar search={search} onSearch={setSearch} onNewTicket={() => setDialogOpen(true)} />

      <section className="grid gap-3 px-8 pt-6 pb-8">
        <header className="mb-1">
          <h1 className="text-xl font-semibold">คิวงาน</h1>
          <p className="text-sm text-ink-2">
            {state.kind === 'ready'
              ? `Ticket ที่ยังไม่ปิด ${items.length} รายการ จากลูกค้า ${contractCount} สัญญา เรียงตามเวลาที่เหลือของ SLA ขั้นถัดไป`
              : 'Ticket ที่ยังไม่ปิด'}
          </p>
        </header>

        <TicketTabs items={items} active={tab} onChange={setTab} />
        <TicketFilters
          customers={customers}
          customerId={customerId}
          tier={tier}
          onCustomer={setCustomerId}
          onTier={setTier}
        />

        {state.kind === 'loading' && <p className="text-ink-2">กำลังโหลดรายการ Ticket...</p>}

        {state.kind === 'error' && (
          <p role="alert" className="rounded-md border border-line bg-surface px-4 py-3">
            {state.message} ตรวจว่า API ทำงานอยู่ (npm run dev) แล้วโหลดหน้านี้อีกครั้ง
          </p>
        )}

        {state.kind === 'ready' && (
          <div className="overflow-x-auto rounded-md border border-line bg-surface">
            {visible.length > 0 ? (
              <TicketTable items={visible} />
            ) : (
              <div className="grid justify-items-start gap-2 px-4 py-6">
                {filtered ? (
                  <>
                    <p>ไม่พบ Ticket ที่ตรงกับเงื่อนไข ลองเปลี่ยนคำค้นหรือล้างตัวกรอง</p>
                    <button type="button" onClick={clearFilters} className="text-brand underline">
                      ล้างคำค้นและตัวกรอง
                    </button>
                  </>
                ) : (
                  <p>ยังไม่มี Ticket ที่เปิดอยู่ กด "รับแจ้งเหตุ" เมื่อลูกค้าแจ้งเข้ามา</p>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {dialogOpen && (
        <NewTicketDialog
          customers={customers}
          onClose={() => setDialogOpen(false)}
          onCreated={(code) => {
            setToast(`รับแจ้งเหตุ ${code} แล้ว`)
            setVersion((v) => v + 1)
          }}
        />
      )}
      <Toast message={toast} onDone={clearToast} />
    </>
  )
}
