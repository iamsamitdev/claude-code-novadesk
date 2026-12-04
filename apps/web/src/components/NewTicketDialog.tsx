import { Plus } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  getJson,
  postJson,
  type Contract,
  type Customer,
  type Priority,
  type TicketChannel
} from '../lib/api'
import { CHANNEL_LABELS, PRIORITY_LABELS, TIER_LABELS, formatThaiDate } from '../lib/labels'

type Props = {
  customers: Customer[]
  onClose: () => void
  onCreated: (code: string) => void
}

const CONTROL =
  'w-full rounded-sm border border-line-strong bg-surface px-2.5 py-1.5 disabled:bg-paper disabled:text-ink-2'

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="grid gap-1">
    <span className="text-sm text-ink-2">{label}</span>
    {children}
  </label>
)

// Error จาก API บอกวิธีแก้อยู่แล้ว กรณีติดต่อไม่ได้ต้องเติมสิ่งที่ต้องทำต่อ
const errorMessage = (error: unknown) => {
  const message = error instanceof Error ? error.message : 'บันทึกไม่ได้'
  return message === 'ติดต่อ API ไม่สำเร็จ' ? `${message} ตรวจว่า API ทำงานอยู่ แล้วลองอีกครั้ง` : message
}

export const NewTicketDialog = ({ customers, onClose, onCreated }: Props) => {
  const dialog = useRef<HTMLDialogElement>(null)
  const [customerId, setCustomerId] = useState('')
  const [contractId, setContractId] = useState('')
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState('')
  const [channel, setChannel] = useState<TicketChannel | ''>('')
  const [requiresOnsite, setRequiresOnsite] = useState(false)
  const [loaded, setLoaded] = useState<{ customerId: string; items: Contract[] }>()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const contracts = loaded?.customerId === customerId ? loaded.items : undefined

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  useEffect(() => {
    if (!customerId) return
    const controller = new AbortController()
    getJson<{ items: Contract[] }>(
      `/api/contracts?${new URLSearchParams({ customerId })}`,
      controller.signal
    )
      .then((data) => setLoaded({ customerId, items: data.items }))
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(errorMessage(reason))
      })
    return () => controller.abort()
  }, [customerId])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const missing = [
      !customerId && 'ลูกค้า',
      !contractId && 'สัญญา',
      !title.trim() && 'เรื่อง',
      !priority && 'ระดับความสำคัญ',
      !channel && 'ช่องทางแจ้ง'
    ].filter(Boolean)
    if (missing.length) {
      setError(`บันทึกไม่ได้ ยังไม่ได้ระบุ ${missing.join(', ')} กรอกให้ครบแล้วบันทึกอีกครั้ง`)
      return
    }
    setSaving(true)
    setError('')
    try {
      const ticket = await postJson<{ code: string }>('/api/tickets', {
        customerId,
        contractId,
        title,
        priority: Number(priority) as Priority,
        channel,
        requiresOnsite
      })
      dialog.current?.close()
      onCreated(ticket.code)
    } catch (reason) {
      setError(errorMessage(reason))
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="new-ticket-title"
      onClose={onClose}
      onCancel={(event) => {
        if (saving) event.preventDefault()
      }}
      className="m-auto w-full max-w-[520px] rounded-md border border-line bg-surface p-0 text-ink backdrop:bg-ink/40"
    >
      <form noValidate onSubmit={submit} className="grid gap-4 p-6">
        <h2 id="new-ticket-title" className="text-lg font-semibold">
          รับแจ้งเหตุ
        </h2>

        <Field label="ลูกค้า">
          <select
            required
            value={customerId}
            onChange={(event) => {
              setCustomerId(event.target.value)
              setContractId('')
              setError('')
            }}
            className={CONTROL}
          >
            <option value="">เลือกลูกค้า</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="สัญญา">
          <select
            required
            disabled={!contracts}
            value={contractId}
            onChange={(event) => setContractId(event.target.value)}
            className={CONTROL}
          >
            <option value="">{customerId ? 'เลือกสัญญา' : 'เลือกลูกค้าก่อน'}</option>
            {contracts?.map((contract) => (
              <option key={contract.id} value={contract.id}>
                {contract.number} {TIER_LABELS[contract.tier]} สิ้นสุด{' '}
                {formatThaiDate(contract.endDate)}
              </option>
            ))}
          </select>
        </Field>

        <Field label="เรื่อง">
          <input
            required
            value={title}
            maxLength={200}
            onChange={(event) => setTitle(event.target.value)}
            className={CONTROL}
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="ระดับความสำคัญ">
            <select
              required
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
              className={CONTROL}
            >
              <option value="">เลือกระดับ</option>
              {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="ช่องทางแจ้ง">
            <select
              required
              value={channel}
              onChange={(event) => setChannel(event.target.value as TicketChannel | '')}
              className={CONTROL}
            >
              <option value="">เลือกช่องทาง</option>
              {Object.entries(CHANNEL_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={requiresOnsite}
            onChange={(event) => setRequiresOnsite(event.target.checked)}
            className="size-4 accent-brand"
          />
          ต้องไปหน้างาน
        </label>

        {error && (
          <p role="alert" className="rounded-sm border border-line-strong bg-paper px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => dialog.current?.close()}
            className="rounded-sm border border-line-strong bg-surface px-3.5 py-1.5 hover:bg-paper"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-sm border border-brand bg-brand px-3.5 py-1.5 font-medium text-surface hover:bg-brand-hover disabled:opacity-60"
          >
            <Plus aria-hidden="true" className="size-4" />
            {saving ? 'กำลังบันทึก...' : 'รับแจ้งเหตุ'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
