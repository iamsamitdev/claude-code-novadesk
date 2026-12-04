import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app'
import type { Db } from '../../db/client'
import { contracts, ticketEvents, tickets } from '../../db/schema'
import { seedReference, seedTickets } from '../../db/seed'
import { createTestDb, seedBasic, TEST_NOW } from '../../db/test-utils'
import { createTicket } from './ticket-service'

describe('Tickets API', () => {
  let db: Db
  let app: ReturnType<typeof createApp>

  beforeEach(async () => {
    db = createTestDb()
    await seedBasic(db)
    app = createApp({ db, now: () => TEST_NOW })
  })

  describe('GET /api/tickets', () => {
    it('คืนเฉพาะ Ticket ที่ยังไม่ปิด เรียงตาม SLA ที่เหลือน้อยไปมาก หยุดนับอยู่ท้าย', async () => {
      const res = await app.request('/api/tickets')

      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.items.map((t: { code: string }) => t.code)).toEqual([
        'ND-2038',
        'ND-2040',
        'ND-2042',
        'ND-2044',
        'ND-2027'
      ])
      expect(body.total).toBe(5)
    })

    it('แต่ละรายการมีลูกค้า สัญญา และ SLA ขั้นถัดไป', async () => {
      const res = await app.request('/api/tickets')
      const body = await res.json()
      const nd2042 = body.items.find((t: { code: string }) => t.code === 'ND-2042')

      expect(nd2042.customer.name).toBe('รพ.เวชธารา')
      expect(nd2042.contract.tier).toBe('premium')
      expect(nd2042.statusLabel).toBe('ตอบรับแล้ว')
      expect(nd2042.sla.label).toBe('ถึงหน้างาน เหลือ 25 นาที')
      expect(nd2042.sla.state).toBe('risk')
    })
  })

  describe('GET /api/tickets/:code', () => {
    it('คืนรายละเอียด Ticket พร้อมหน้างานและประวัติ', async () => {
      const res = await app.request('/api/tickets/ND-2038')

      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.site.name).toBe('อาคารอำนวยการ')
      expect(body.engineer.name).toBe('วิชัย สายทอง')
      expect(body.events[0].body).toBe('รับแจ้งเหตุ ND-2038')
    })

    it('ตอบ 404 เมื่อไม่พบ Ticket', async () => {
      const res = await app.request('/api/tickets/ND-9999')

      expect(res.status).toBe(404)
      const body = await res.json()
      expect(body.error.message).toBe('ไม่พบ Ticket ND-9999 ตรวจเลข Ticket อีกครั้ง')
    })

    it('ตอบ 400 เมื่อเลข Ticket ผิดรูปแบบ', async () => {
      const res = await app.request('/api/tickets/2042')

      expect(res.status).toBe(400)
      const body = await res.json()
      expect(body.error.code).toBe('VALIDATION_ERROR')
    })
  })
})

describe('createTicket', () => {
  it('สร้าง Ticket ใหม่ต่อจากเลขล่าสุด สถานะเริ่มต้นเป็น new', async () => {
    const db = createTestDb()
    await seedBasic(db)

    const ticket = await createTicket(
      db,
      {
        customerId: 'cus-vejthara',
        contractId: 'ma-2569-014',
        title: 'เครื่องพิมพ์ห้องจ่ายยาไม่พิมพ์',
        priority: 3,
        channel: 'phone',
        requiresOnsite: false
      },
      TEST_NOW
    )

    expect(ticket.code).toBe('ND-2045')
    expect(ticket.status).toBe('new')
    expect(ticket.reportedAt).toBe(TEST_NOW.toISOString())
    expect(ticket.contract.tier).toBe('premium')
  })
})

const validInput = {
  customerId: 'cus-vejthara',
  contractId: 'ma-2569-014',
  title: 'เครื่องพิมพ์ห้องจ่ายยาไม่พิมพ์',
  priority: 3,
  channel: 'line',
  requiresOnsite: true
} as const

const setup = async (now = TEST_NOW) => {
  const db = createTestDb()
  await seedBasic(db)
  return { db, app: createApp({ db, now: () => now }) }
}

const post = (app: ReturnType<typeof createApp>, body: unknown) =>
  app.request('/api/tickets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  })

const search = async (app: ReturnType<typeof createApp>, params: Record<string, string>) => {
  const res = await app.request(`/api/tickets?${new URLSearchParams(params)}`)
  expect(res.status).toBe(200)
  const body = await res.json()
  return body.items.map((t: { code: string }) => t.code) as string[]
}

describe('POST /api/tickets', () => {
  it('สร้าง Ticket ตอบ 201 พร้อมเลข สถานะ เวลารับแจ้ง ช่องทาง และเหตุการณ์', async () => {
    const { db, app } = await setup()

    const res = await post(app, validInput)

    expect(res.status).toBe(201)
    const body = await res.json()
    expect(body).toMatchObject({
      code: 'ND-2045',
      status: 'new',
      channel: 'line',
      requiresOnsite: true,
      reportedAt: TEST_NOW.toISOString()
    })
    const events = await db.select().from(ticketEvents)
    expect(events.map((e) => e.body)).toContain('รับแจ้งเหตุ ND-2045')
    expect(await search(app, {})).toContain('ND-2045')
  })

  it.each([
    [
      'ไม่พบสัญญา',
      { contractId: 'ma-none' },
      'CONTRACT_NOT_FOUND',
      'บันทึกไม่ได้ ไม่พบสัญญาที่เลือก เลือกสัญญาใหม่อีกครั้ง'
    ],
    [
      'สัญญาของลูกค้าอื่น',
      { contractId: 'ma-2569-003' },
      'CONTRACT_CUSTOMER_MISMATCH',
      'บันทึกไม่ได้ สัญญา MA-2569-003 ไม่ใช่ของลูกค้าที่เลือก เลือกสัญญาของลูกค้ารายนี้'
    ],
    [
      'สัญญาสิ้นสุดแล้ว',
      { customerId: 'cus-pruksa-foods', contractId: 'ma-2568-031' },
      'CONTRACT_EXPIRED',
      'บันทึกไม่ได้ สัญญา MA-2568-031 สิ้นสุดแล้วเมื่อ 30 ก.ย. 2569 เลือกสัญญาที่ยังใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า'
    ],
    [
      'หน้างานของลูกค้าอื่น',
      { siteId: 'site-napalai-bangna' },
      'SITE_CUSTOMER_MISMATCH',
      'บันทึกไม่ได้ หน้างานไม่ใช่ของลูกค้าที่เลือก เลือกหน้างานใหม่'
    ]
  ])('ตอบ 422 เมื่อ%s และไม่บันทึก', async (_, override, code, message) => {
    const { db, app } = await setup()
    const before = (await db.select().from(tickets)).length

    const res = await post(app, { ...validInput, ...override })

    expect(res.status).toBe(422)
    expect(await res.json()).toEqual({ error: { code, message } })
    expect(await db.select().from(tickets)).toHaveLength(before)
  })

  it('ตอบ 422 เมื่อสัญญายังไม่เริ่ม', async () => {
    const { db, app } = await setup()
    await db.insert(contracts).values({
      id: 'ma-future',
      number: 'MA-2570-001',
      customerId: 'cus-vejthara',
      tier: 'basic',
      startDate: '2027-01-01',
      endDate: '2027-12-31'
    })
    const before = (await db.select().from(tickets)).length

    const res = await post(app, { ...validInput, contractId: 'ma-future' })

    expect(res.status).toBe(422)
    const body = await res.json()
    expect(body.error.code).toBe('CONTRACT_NOT_STARTED')
    expect(body.error.message).toContain('จะเริ่มวันที่ 1 ม.ค. 2570')
    expect(await db.select().from(tickets)).toHaveLength(before)
  })

  // สัญญา MA-2569-003 สิ้นสุด 31 ธ.ค. 2569 และเวลาไทยคือ UTC+7
  it.each([
    ['23:59 น. ของวันสุดท้าย', '2026-12-31T16:59:00.000Z', 201],
    ['00:00 น. ของวันถัดไป', '2026-12-31T17:00:00.000Z', 422]
  ])('ตรวจวันสิ้นสุดตามเวลาไทย: %s', async (_, instant, status) => {
    const { app } = await setup(new Date(instant))

    const res = await post(app, {
      ...validInput,
      customerId: 'cus-napalai-logis',
      contractId: 'ma-2569-003'
    })

    expect(res.status).toBe(status)
  })

  it.each([
    ['ไม่ส่งลูกค้า', { customerId: undefined }, 'ต้องเลือกลูกค้า'],
    ['ไม่ส่งสัญญา', { contractId: undefined }, 'ต้องเลือกสัญญา'],
    ['ไม่ส่งเรื่อง', { title: undefined }, 'ต้องระบุเรื่อง'],
    ['เรื่องมีแต่ช่องว่าง', { title: '   ' }, 'ต้องระบุเรื่อง'],
    ['เรื่องยาว 201 ตัวอักษร', { title: 'ก'.repeat(201) }, 'เรื่องยาวเกิน 200 ตัวอักษร'],
    ['ไม่ส่งระดับ', { priority: undefined }, 'ต้องเลือกระดับความสำคัญ 1 ถึง 4'],
    ['ระดับ 0', { priority: 0 }, 'ต้องเลือกระดับความสำคัญ 1 ถึง 4'],
    ['ระดับ 5', { priority: 5 }, 'ต้องเลือกระดับความสำคัญ 1 ถึง 4'],
    ['ระดับ 2.5', { priority: 2.5 }, 'ต้องเลือกระดับความสำคัญ 1 ถึง 4'],
    ['ระดับเป็นข้อความ', { priority: '2' }, 'ต้องเลือกระดับความสำคัญ 1 ถึง 4'],
    ['ไม่ส่งช่องทาง', { channel: undefined }, 'ต้องเลือกช่องทางแจ้งเหตุ'],
    ['ช่องทางนอกรายการ', { channel: 'fax' }, 'ต้องเลือกช่องทางแจ้งเหตุ']
  ])('ตอบ 400 เมื่อ%s', async (_, override, message) => {
    const { app } = await setup()

    const res = await post(app, { ...validInput, ...override })

    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.error.code).toBe('VALIDATION_ERROR')
    expect(body.error.message).toContain(message)
  })

  it('ตอบ 400 INVALID_JSON เมื่อ JSON เสีย', async () => {
    const { app } = await setup()

    const res = await post(app, '{"title":')

    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe('INVALID_JSON')
  })
})

describe('GET /api/tickets ค้นหาและกรอง', () => {
  it.each([
    ['เลข Ticket', 'nd-2040', ['ND-2040']],
    ['เรื่อง', 'firewall', ['ND-2027']],
    ['ชื่อลูกค้า', 'เวชธารา', ['ND-2038', 'ND-2042']],
    ['เลขสัญญา', 'MA-2569-003', ['ND-2044']],
    ['คำค้นที่ตัดช่องว่างแล้วว่าง', '   ', ['ND-2038', 'ND-2040', 'ND-2042', 'ND-2044', 'ND-2027']],
    ['คำที่ไม่มี', 'ไม่มีคำนี้', []],
    ['เครื่องหมาย %', '%', []],
    ['เครื่องหมาย _', '_', []],
    ["เครื่องหมาย '", "'", []]
  ])('ค้นด้วย%s', async (_, q, expected) => {
    const { app } = await setup()

    expect(await search(app, { q })).toEqual(expected)
  })

  it.each<[Record<string, string>, string[]]>([
    [{ status: 'new' }, ['ND-2040']],
    [{ status: 'resolved' }, ['ND-2001']],
    [{ tier: 'premium' }, ['ND-2038', 'ND-2042', 'ND-2044']],
    [{ customerId: 'cus-pruksa-foods' }, ['ND-2027']],
    [{ tier: 'premium', customerId: 'cus-vejthara', q: 'wi-fi' }, ['ND-2042']],
    [{ status: '', tier: '', customerId: 'cus-sriaksorn' }, ['ND-2040']]
  ])('กรอง %o', async (params, expected) => {
    const { app } = await setup()

    expect(await search(app, params)).toEqual(expected)
  })

  it.each(['status=closed', 'tier=gold'])('ตอบ 400 เมื่อ %s', async (query) => {
    const { app } = await setup()

    const res = await app.request(`/api/tickets?${query}`)

    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR')
  })
})

describe('เลข Ticket', () => {
  const setupWithCodes = async (codes: string[]) => {
    const db = createTestDb()
    await seedReference(db)
    if (codes.length) {
      await seedTickets(
        db,
        codes.map((code) => ({ ...validInput, code, reportedAgo: 1 })),
        TEST_NOW
      )
    }
    return db
  }

  it.each([
    [[], 'ND-1'],
    [['ND-9', 'ND-10'], 'ND-11'],
    [['ND-9999', 'ND-10000'], 'ND-10001']
  ])('เมื่อมี %j เลขถัดไปคือ %s', async (codes, expected) => {
    const db = await setupWithCodes(codes)

    expect((await createTicket(db, validInput, TEST_NOW)).code).toBe(expected)
  })

  it('สร้างพร้อมกัน 10 รายการได้เลขไม่ซ้ำ', async () => {
    const db = await setupWithCodes([])

    const created = await Promise.all(
      Array.from({ length: 10 }, () => createTicket(db, validInput, TEST_NOW))
    )

    expect(new Set(created.map((t) => t.code)).size).toBe(10)
  })
})
