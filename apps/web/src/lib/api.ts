// ชนิดข้อมูลและตัวช่วยเรียก NovaDesk API (Vite ส่งต่อ /api ไปที่พอร์ต 3000)

export type ContractTier = 'premium' | 'standard' | 'basic'
export type TicketStatus =
  'new' | 'acknowledged' | 'in_progress' | 'en_route' | 'waiting_customer' | 'resolved'
export type SlaState = 'ok' | 'risk' | 'breach' | 'paused'
export type TicketChannel = 'phone' | 'email' | 'line' | 'portal'
export type Priority = 1 | 2 | 3 | 4

export type Customer = { id: string; name: string }
export type Contract = {
  id: string
  number: string
  customerId: string
  tier: ContractTier
  endDate: string
}

export type NewTicketInput = {
  customerId: string
  contractId: string
  title: string
  priority: Priority
  channel: TicketChannel
  requiresOnsite: boolean
}

export type TicketListItem = {
  id: number
  code: string
  title: string
  priority: Priority
  status: TicketStatus
  statusLabel: string
  requiresOnsite: boolean
  customer: { id: string; name: string }
  contract: { id: string; number: string; tier: ContractTier; tierLabel: string }
  engineer: { id: string; name: string; initials: string } | null
  sla: { state: SlaState; label: string; target: string; usedPercent: number }
}

type ApiError = { error?: { code: string; message: string } }

// ใช้เมื่อไม่ได้คำตอบรูปแบบ Error ของ API เช่น API ปิดอยู่ (Proxy ตอบ 500 โดยไม่มีเนื้อหา)
const UNREACHABLE = 'ติดต่อ API ไม่สำเร็จ ตรวจว่า API ทำงานอยู่ (npm run dev) แล้วลองอีกครั้ง'

const requestJson = async <T>(path: string, init: RequestInit): Promise<T> => {
  const res = await fetch(path, init).catch((error: unknown) => {
    if (init.signal?.aborted) throw error
    throw new Error(UNREACHABLE)
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiError | null
    throw new Error(body?.error?.message ?? UNREACHABLE)
  }
  return (await res.json()) as T
}

export const getJson = <T>(path: string, signal?: AbortSignal) => requestJson<T>(path, { signal })

export const postJson = <T>(path: string, data: unknown) =>
  requestJson<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
