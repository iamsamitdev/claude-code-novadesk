// จัดรูปแบบข้อมูล Ticket สำหรับแสดงผลและส่งออก (ย้ายมาจาก legacy/ticket-utils.ts โดยคงพฤติกรรมเดิม)

import { calcSla } from '../../legacy/sla'

const STATUS_LABELS = new Map<unknown, string>([
  ['new', 'ใหม่'],
  ['acknowledged', 'ตอบรับแล้ว'],
  ['in_progress', 'กำลังแก้ไข'],
  ['en_route', 'ช่างกำลังเดินทาง'],
  ['waiting_customer', 'รอลูกค้า'],
  ['resolved', 'แก้ไขแล้ว']
])

/** ค่าที่ไม่รู้จักถูกส่งกลับตามเดิม */
export const statusLabel = <T>(status: T): string | T => STATUS_LABELS.get(status) ?? status

type PriorityValue = number | string | null | undefined

/** เทียบด้วย == จึงรับตัวเลขที่เป็นข้อความได้ */
export const priorityLabel = (p: PriorityValue): string => {
  if (p == 1) return 'P1 วิกฤต'
  if (p == 2) return 'P2 สูง'
  if (p == 3) return 'P3 ปานกลาง'
  if (p == 4) return 'P4 คำขอบริการ'
  return 'P' + p
}

/** ค่าที่ไม่รู้จักถูกส่งกลับตามเดิม */
export const tierLabel = <T>(tier: T): string | T => {
  if (tier == 'premium') return 'Premium'
  if (tier == 'standard') return 'Standard'
  if (tier == 'basic') return 'Basic'
  return tier
}

export const THAI_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.'
]

type DateValue = string | number | Date | null | undefined

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000

/** เลื่อนเวลาเป็น UTC+7 เพื่ออ่านค่าด้วยเมธอด getUTC* */
const toBangkokClock = (date: Date) => new Date(date.getTime() + BANGKOK_OFFSET_MS)

/** ข้อความยาว 10 ตัวอักษรถือเป็นวันที่ล้วน (เที่ยงคืนเวลาไทย) */
const parseDateValue = (value: string | number | Date) =>
  typeof value === 'string' && value.length === 10
    ? new Date(value + 'T00:00:00+07:00')
    : new Date(value)

const pad2 = (n: number) => (n < 10 ? '0' + n : '' + n)

/** วันที่แบบไทย เช่น 30 ก.ย. 2569 (เวลาประเทศไทย UTC+7) */
export const formatThaiDate = (value: DateValue) => {
  if (!value) return ''
  const th = toBangkokClock(parseDateValue(value))
  return th.getUTCDate() + ' ' + THAI_MONTHS[th.getUTCMonth()] + ' ' + (th.getUTCFullYear() + 543)
}

/** เวลาแบบไทย เช่น 12:45 */
export const formatThaiTime = (value: DateValue) => {
  if (!value) return ''
  const th = toBangkokClock(new Date(value))
  return pad2(th.getUTCHours()) + ':' + pad2(th.getUTCMinutes())
}

type RowInput = {
  ticket: {
    id: string | number
    code: string
    title: string
    priority: number
    status: string
    requiresOnsite?: unknown
    reportedAt: string
  }
  customer: { id: string; name: string }
  contract: { id: string; number: string; tier: string }
  engineer?: { id: string | null; name: string; initials: string } | null
}

const formatThaiDateTime = (value: DateValue) => formatThaiDate(value) + ' ' + formatThaiTime(value)

const toCustomerSummary = <T extends RowInput['customer']>({ id, name }: T) => ({
  id: id as T['id'],
  name
})

const toContractSummary = <T extends RowInput['contract']>({ id, number, tier }: T) => ({
  id,
  number,
  tier: tier as T['tier'],
  tierLabel: tierLabel(tier)
})

/** แถวจาก Left Join อาจไม่มีช่าง */
const toEngineerSummary = (engineer: RowInput['engineer']) =>
  engineer && engineer.id
    ? { id: engineer.id, name: engineer.name, initials: engineer.initials }
    : null

/** ประกอบแถวของรายการ Ticket ให้หน้าเว็บ (row มาจาก Query แบบ Join) */
export const toTicketRow = <T extends RowInput>(row: T, now?: Date | string | number) => {
  const t: T['ticket'] = row.ticket
  const sla = calcSla(t, row.contract.tier, now)
  return {
    id: t.id as T['ticket']['id'],
    code: t.code,
    title: t.title,
    priority: t.priority,
    priorityLabel: priorityLabel(t.priority),
    status: t.status as T['ticket']['status'],
    statusLabel: statusLabel(t.status),
    requiresOnsite: t.requiresOnsite ? true : false,
    reportedAt: t.reportedAt,
    reportedAtText: formatThaiDateTime(t.reportedAt),
    customer: toCustomerSummary<T['customer']>(row.customer),
    contract: toContractSummary<T['contract']>(row.contract),
    engineer: toEngineerSummary(row.engineer),
    sla
  }
}

// ชนิดข้อมูลที่คาดหวัง ไม่ได้รับประกันตอน Runtime (เช่น title ที่ไม่ใช่ข้อความจะ throw)
type TicketDraft = {
  title?: string
  customerId?: unknown
  contractId?: unknown
  priority?: number | null
}

const titleErrors = ({ title }: TicketDraft) => {
  const errors: string[] = []
  if (!title || title.trim() == '') errors.push('ต้องระบุเรื่อง')
  if (title && title.length > 200) errors.push('เรื่องยาวเกิน 200 ตัวอักษร')
  return errors
}

const referenceErrors = ({ customerId, contractId }: TicketDraft) => {
  const errors: string[] = []
  if (!customerId) errors.push('ต้องระบุลูกค้า')
  if (!contractId) errors.push('ต้องระบุสัญญา')
  return errors
}

const priorityErrors = ({ priority }: TicketDraft) => {
  if (priority == undefined) return ['ต้องระบุระดับความสำคัญ']
  if (priority < 1 || priority > 4) return ['ระดับความสำคัญต้องเป็น 1-4']
  return []
}

/** ตรวจข้อมูลแบบเดิม (ก่อนใช้ Zod) คืนรายการข้อความ Error */
export const validateTicket = (data: unknown): string[] => {
  if (!data) return ['ไม่มีข้อมูล']
  const draft = data as TicketDraft
  return [...titleErrors(draft), ...referenceErrors(draft), ...priorityErrors(draft)]
}

type CsvRow = {
  code: string
  title: string
  customer: { name: string }
  contract: { number: string; tier: string }
  priority: number
  status: string
  sla: { label: string }
}

const CSV_HEADER = 'code,title,customer,contract,tier,priority,status,sla\n'

const quoteCsv = (value: string) => `"${('' + value).replace(/"/g, '""')}"`

/** ครอบเครื่องหมายคำพูดเฉพาะเรื่อง ช่องอื่นเขียนค่าดิบ */
const toCsvLine = (r: CsvRow) =>
  `${r.code},${quoteCsv(r.title)},${r.customer.name},${r.contract.number},${r.contract.tier},${r.priority},${r.status},${r.sla.label}
`

/** Export รายการ Ticket เป็น CSV (ใช้โดยสคริปต์รายงานภายนอก) */
export const toCsv = (rows: CsvRow[]) => CSV_HEADER + rows.map(toCsvLine).join('')

const compareCodeDesc = (a: { code: string }, b: { code: string }) =>
  a.code < b.code ? 1 : a.code > b.code ? -1 : 0

/** เรียงตามรหัส Ticket จากใหม่ไปเก่า (เทียบเป็นข้อความ) แก้ Array ต้นฉบับและคืนตัวเดิม */
export const sortByCodeDesc = <T extends { code: string }>(rows: T[]) => rows.sort(compareCodeDesc)
