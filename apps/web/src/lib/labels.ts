import type { ContractTier, Priority, TicketChannel } from './api'

export const TIER_LABELS: Record<ContractTier, string> = {
  premium: 'Premium',
  standard: 'Standard',
  basic: 'Basic'
}

export const PRIORITY_LABELS: Record<Priority, string> = {
  1: 'P1 วิกฤต',
  2: 'P2 สูง',
  3: 'P3 ปานกลาง',
  4: 'P4 คำขอบริการ'
}

export const CHANNEL_LABELS: Record<TicketChannel, string> = {
  phone: 'โทรศัพท์',
  email: 'อีเมล',
  line: 'LINE',
  portal: 'Portal ลูกค้า'
}

const thaiDate = new Intl.DateTimeFormat('th-TH-u-ca-buddhist', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'short',
  day: 'numeric'
})

/** แปลงวันที่ YYYY-MM-DD เป็นข้อความแบบพุทธศักราช เช่น 30 ก.ย. 2569 */
export const formatThaiDate = (date: string) => thaiDate.format(new Date(`${date}T00:00:00Z`))
