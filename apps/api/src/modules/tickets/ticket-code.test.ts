import { describe, expect, it } from 'vitest'
import { seedReference, seedTickets } from '../../db/seed'
import { createTestDb, TEST_NOW } from '../../db/test-utils'
import { createTicket } from './ticket-service'

const input = {
  customerId: 'cus-vejthara',
  contractId: 'ma-2569-014',
  title: 'เครื่องพิมพ์ห้องจ่ายยาไม่พิมพ์',
  priority: 3,
  channel: 'phone',
  requiresOnsite: false
} as const

describe('เลข Ticket ถัดไป', () => {
  it('เมื่อมี ND-1 ถึง ND-1000 Ticket ใหม่ได้ ND-1001', async () => {
    const db = createTestDb()
    await seedReference(db)
    await seedTickets(
      db,
      Array.from({ length: 1000 }, (_, i) => ({ ...input, code: `ND-${i + 1}`, reportedAgo: 1 })),
      TEST_NOW
    )

    const ticket = await createTicket(db, input, TEST_NOW)

    expect(ticket.code).toBe('ND-1001')
  })
})
