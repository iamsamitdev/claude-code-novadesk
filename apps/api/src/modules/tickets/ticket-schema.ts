import { z } from 'zod'
import { CONTRACT_TIERS, TICKET_CHANNELS, TICKET_STATUSES } from '../../db/schema'

export const ticketCodeParam = z.object({
  code: z.string().regex(/^ND-\d+$/, 'เลข Ticket ต้องอยู่ในรูปแบบ ND-1234')
})

const requiredId = (message: string) => z.string({ error: message }).min(1, message)

const TITLE_REQUIRED = 'ต้องระบุเรื่อง'
const PRIORITY_INVALID = 'ต้องเลือกระดับความสำคัญ 1 ถึง 4'

export const createTicketInput = z.object(
  {
    customerId: requiredId('ต้องเลือกลูกค้า'),
    contractId: requiredId('ต้องเลือกสัญญา'),
    siteId: requiredId('ต้องเลือกหน้างาน').optional(),
    title: z
      .string({ error: TITLE_REQUIRED })
      .trim()
      .min(1, TITLE_REQUIRED)
      .max(200, 'เรื่องยาวเกิน 200 ตัวอักษร'),
    description: z
      .string({ error: 'รายละเอียดต้องเป็นข้อความ' })
      .max(5000, 'รายละเอียดยาวเกิน 5000 ตัวอักษร')
      .optional(),
    priority: z
      .number({ error: PRIORITY_INVALID })
      .int(PRIORITY_INVALID)
      .min(1, PRIORITY_INVALID)
      .max(4, PRIORITY_INVALID),
    channel: z.enum(TICKET_CHANNELS, { error: 'ต้องเลือกช่องทางแจ้งเหตุ' }),
    requiresOnsite: z.boolean({ error: 'ต้องระบุว่าต้องไปหน้างานหรือไม่' }).default(false)
  },
  { error: 'ต้องส่งข้อมูล Ticket เป็น JSON Object' }
)

export type CreateTicketInput = z.infer<typeof createTicketInput>

// ค่าว่างใน Query string ถือว่าไม่ได้ระบุ
const optionalQuery = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional())

export const listTicketsQuery = z.object({
  q: optionalQuery(z.string().trim().max(200, 'คำค้นยาวเกิน 200 ตัวอักษร')),
  status: optionalQuery(z.enum(TICKET_STATUSES, { error: 'สถานะที่ใช้กรองไม่ถูกต้อง' })),
  tier: optionalQuery(z.enum(CONTRACT_TIERS, { error: 'ระดับสัญญาที่ใช้กรองไม่ถูกต้อง' })),
  customerId: optionalQuery(z.string())
})

export type ListTicketsQuery = z.infer<typeof listTicketsQuery>
