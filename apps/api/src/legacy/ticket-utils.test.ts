import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  THAI_MONTHS,
  formatThaiDate,
  formatThaiTime,
  priorityLabel,
  sortByCodeDesc,
  statusLabel,
  tierLabel,
  toCsv,
  toTicketRow,
  validateTicket
} from './ticket-utils'

// Characterization Test: บันทึกพฤติกรรมปัจจุบันของโค้ดเดิม ไม่ใช่พฤติกรรมที่ควรจะเป็น
// กรณีที่ดูเหมือนบั๊กมีเครื่องหมาย "พฤติกรรมเดิม"

describe('THAI_MONTHS', () => {
  it('เป็นชื่อเดือนย่อ 12 เดือนเรียงตามลำดับ', () => {
    expect(THAI_MONTHS).toEqual([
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
    ])
  })
})

describe('statusLabel', () => {
  it.each([
    ['new', 'ใหม่'],
    ['acknowledged', 'ตอบรับแล้ว'],
    ['in_progress', 'กำลังแก้ไข'],
    ['en_route', 'ช่างกำลังเดินทาง'],
    ['waiting_customer', 'รอลูกค้า'],
    ['resolved', 'แก้ไขแล้ว']
  ])('%s → %s', (status, label) => {
    expect(statusLabel(status)).toBe(label)
  })

  it.each(['closed', 'NEW', '', null, undefined])('ค่าที่ไม่รู้จัก %j ถูกส่งกลับตามเดิม', (value) => {
    expect(statusLabel(value)).toBe(value) // พฤติกรรมเดิม
  })
})

describe('priorityLabel', () => {
  it.each([
    [1, 'P1 วิกฤต'],
    [2, 'P2 สูง'],
    [3, 'P3 ปานกลาง'],
    [4, 'P4 คำขอบริการ']
  ])('%i → %s', (priority, label) => {
    expect(priorityLabel(priority)).toBe(label)
  })

  it('รับตัวเลขที่เป็นข้อความได้เพราะเทียบด้วย ==', () => {
    expect(priorityLabel('1')).toBe('P1 วิกฤต') // พฤติกรรมเดิม
  })

  it.each([
    [0, 'P0'],
    [5, 'P5'],
    [null, 'Pnull'],
    [undefined, 'Pundefined']
  ])('ค่านอกช่วง %j → %s', (priority, label) => {
    expect(priorityLabel(priority)).toBe(label) // พฤติกรรมเดิม
  })
})

describe('tierLabel', () => {
  it.each([
    ['premium', 'Premium'],
    ['standard', 'Standard'],
    ['basic', 'Basic']
  ])('%s → %s', (tier, label) => {
    expect(tierLabel(tier)).toBe(label)
  })

  it.each(['gold', 'Premium', '', null, undefined])('ค่าที่ไม่รู้จัก %j ถูกส่งกลับตามเดิม', (value) => {
    expect(tierLabel(value)).toBe(value) // พฤติกรรมเดิม
  })
})

describe('formatThaiDate', () => {
  it.each([
    ['2026-09-30', '30 ก.ย. 2569'],
    ['2026-01-01', '1 ม.ค. 2569'],
    ['2026-12-31T16:59:59.000Z', '31 ธ.ค. 2569'],
    ['2026-12-31T17:00:00.000Z', '1 ม.ค. 2570'],
    ['2026-12-31T23:00:00+07:00', '31 ธ.ค. 2569']
  ])('%s → %s', (value, text) => {
    expect(formatThaiDate(value)).toBe(text)
  })

  it('รับ Date และตัวเลข Timestamp ได้', () => {
    const date = new Date('2026-12-03T07:00:00.000Z')

    expect(formatThaiDate(date)).toBe('3 ธ.ค. 2569')
    expect(formatThaiDate(date.getTime())).toBe('3 ธ.ค. 2569')
  })

  it.each(['', null, undefined, 0])('ค่าที่เป็น falsy %j ได้ข้อความว่าง', (value) => {
    expect(formatThaiDate(value)).toBe('') // พฤติกรรมเดิม: 0 (1 ม.ค. 1970) ก็ได้ข้อความว่าง
  })

  it.each(['ไม่ใช่วันที่', 'abcdefghij'])('ค่าผิดรูปแบบ %s ไม่ throw', (value) => {
    expect(formatThaiDate(value)).toBe('NaN undefined NaN') // พฤติกรรมเดิม
  })

  it('วันที่ไม่มีจริงถูกเลื่อนไปเดือนถัดไป', () => {
    expect(formatThaiDate('2026-02-30')).toBe('2 มี.ค. 2569') // พฤติกรรมเดิม
  })
})

describe('formatThaiTime', () => {
  it.each([
    ['2026-12-03T05:45:00.000Z', '12:45'],
    ['2026-12-03T02:05:00.000Z', '09:05'],
    ['2026-12-03T17:00:00.000Z', '00:00'],
    ['2026-12-03T16:59:59.999Z', '23:59']
  ])('%s → %s', (value, text) => {
    expect(formatThaiTime(value)).toBe(text)
  })

  it('ข้อความที่มีแต่วันที่ถูกอ่านเป็นเที่ยงคืน UTC', () => {
    expect(formatThaiTime('2026-12-03')).toBe('07:00') // พฤติกรรมเดิม: ต่างจาก formatThaiDate
  })

  it.each(['', null, undefined, 0])('ค่าที่เป็น falsy %j ได้ข้อความว่าง', (value) => {
    expect(formatThaiTime(value)).toBe('') // พฤติกรรมเดิม
  })

  it('ค่าผิดรูปแบบไม่ throw', () => {
    expect(formatThaiTime('ไม่ใช่เวลา')).toBe('NaN:NaN') // พฤติกรรมเดิม
  })
})

const NOW = '2026-12-03T07:00:00.000Z'

const makeRow = (ticket: object = {}, extra: object = {}) => ({
  ticket: {
    id: 't-1',
    code: 'ND-2042',
    title: 'Wi-Fi ใช้งานไม่ได้',
    priority: 2,
    status: 'new',
    requiresOnsite: true,
    reportedAt: '2026-12-03T06:55:00.000Z',
    ...ticket
  },
  customer: { id: 'cus-1', name: 'ลูกค้าทดสอบ', note: 'ไม่ส่งออก' },
  contract: { id: 'ma-1', number: 'MA-2569-014', tier: 'premium', endDate: '2027-01-01' },
  engineer: { id: 'eng-1', name: 'ช่างทดสอบ', initials: 'ชท', phone: 'ไม่ส่งออก' },
  ...extra
})

describe('toTicketRow', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('ประกอบแถวพร้อมข้อความไทยและ SLA โดยตัดฟิลด์ที่ไม่ใช้ออก', () => {
    expect(toTicketRow(makeRow(), NOW)).toStrictEqual({
      id: 't-1',
      code: 'ND-2042',
      title: 'Wi-Fi ใช้งานไม่ได้',
      priority: 2,
      priorityLabel: 'P2 สูง',
      status: 'new',
      statusLabel: 'ใหม่',
      requiresOnsite: true,
      reportedAt: '2026-12-03T06:55:00.000Z',
      reportedAtText: '3 ธ.ค. 2569 13:55',
      customer: { id: 'cus-1', name: 'ลูกค้าทดสอบ' },
      contract: { id: 'ma-1', number: 'MA-2569-014', tier: 'premium', tierLabel: 'Premium' },
      engineer: { id: 'eng-1', name: 'ช่างทดสอบ', initials: 'ชท' },
      sla: {
        stage: 'ack',
        stageName: 'ตอบรับ',
        state: 'ok',
        remainingMinutes: 10,
        usedPercent: 33,
        label: 'ตอบรับ เหลือ 10 นาที',
        target: 'SLA 15 นาที'
      }
    })
  })

  it.each([null, undefined, { id: null, name: null, initials: null }, { id: '', name: 'ช่าง' }])(
    'ช่าง %j ได้ engineer เป็น null',
    (engineer) => {
      expect(toTicketRow(makeRow({}, { engineer }), NOW).engineer).toBeNull()
    }
  )

  it.each([
    [1, true],
    [0, false],
    [null, false],
    [undefined, false],
    ['false', true] // พฤติกรรมเดิม: ข้อความ 'false' ถือเป็นจริง
  ])('requiresOnsite %j → %s', (value, expected) => {
    expect(toTicketRow(makeRow({ requiresOnsite: value }), NOW).requiresOnsite).toBe(expected)
  })

  it('ไม่ส่ง now จะใช้เวลาปัจจุบันของเครื่อง', () => {
    vi.useFakeTimers({ now: new Date(NOW) })

    expect(toTicketRow(makeRow()).sla.remainingMinutes).toBe(10)
  })

  it('reportedAt ว่างได้ reportedAtText เป็นช่องว่างหนึ่งตัว', () => {
    expect(toTicketRow(makeRow({ reportedAt: '' }), NOW).reportedAtText).toBe(' ') // พฤติกรรมเดิม
  })

  it('ระดับสัญญาที่ไม่รู้จักทำให้ throw เมื่อ Ticket ยังไม่ปิด', () => {
    const row = makeRow({}, { contract: { id: 'ma-1', number: 'MA-1', tier: 'gold' } })

    expect(() => toTicketRow(row, NOW)).toThrow(TypeError) // พฤติกรรมเดิม
  })

  it('ระดับสัญญาที่ไม่รู้จักผ่านได้เมื่อ Ticket ปิดแล้ว', () => {
    const row = makeRow(
      { status: 'resolved' },
      { contract: { id: 'ma-1', number: 'MA-1', tier: 'gold' } }
    )

    const result = toTicketRow(row, NOW)

    expect(result.contract.tierLabel).toBe('gold') // พฤติกรรมเดิม
    expect(result.sla.label).toBe('แก้ไขแล้ว')
  })

  it.each(['ticket', 'contract', 'customer'])('ไม่มี %s ใน row จะ throw', (key) => {
    expect(() => toTicketRow(makeRow({}, { [key]: undefined }), NOW)).toThrow(TypeError)
  })
})

const validData = { title: 'เรื่อง', customerId: 'cus-1', contractId: 'ma-1', priority: 2 }

describe('validateTicket', () => {
  it('ข้อมูลครบได้รายการว่าง', () => {
    expect(validateTicket(validData)).toEqual([])
  })

  it.each([null, undefined, 0, ''])('ข้อมูล %j ได้ "ไม่มีข้อมูล"', (data) => {
    expect(validateTicket(data)).toEqual(['ไม่มีข้อมูล'])
  })

  it('Object ว่างได้ Error ครบทุกช่องตามลำดับ', () => {
    expect(validateTicket({})).toEqual([
      'ต้องระบุเรื่อง',
      'ต้องระบุลูกค้า',
      'ต้องระบุสัญญา',
      'ต้องระบุระดับความสำคัญ'
    ])
  })

  it.each(['', '   '])('เรื่อง %j ถือว่าไม่ได้ระบุ', (title) => {
    expect(validateTicket({ ...validData, title })).toEqual(['ต้องระบุเรื่อง'])
  })

  it('เรื่องยาว 200 ตัวอักษรผ่าน 201 ไม่ผ่าน', () => {
    expect(validateTicket({ ...validData, title: 'a'.repeat(200) })).toEqual([])
    expect(validateTicket({ ...validData, title: 'a'.repeat(201) })).toEqual([
      'เรื่องยาวเกิน 200 ตัวอักษร'
    ])
  })

  it('นับความยาวรวมช่องว่างหัวท้าย', () => {
    expect(validateTicket({ ...validData, title: ' ' + 'a'.repeat(200) })).toEqual([
      'เรื่องยาวเกิน 200 ตัวอักษร' // พฤติกรรมเดิม
    ])
  })

  it('เรื่องที่เป็นช่องว่างยาวเกินได้ Error สองข้อ', () => {
    expect(validateTicket({ ...validData, title: ' '.repeat(201) })).toEqual([
      'ต้องระบุเรื่อง',
      'เรื่องยาวเกิน 200 ตัวอักษร' // พฤติกรรมเดิม
    ])
  })

  it('เรื่องที่ไม่ใช่ข้อความทำให้ throw', () => {
    expect(() => validateTicket({ ...validData, title: 123 })).toThrow(TypeError) // พฤติกรรมเดิม
  })

  it('รหัสลูกค้าและสัญญาเป็น 0 ถือว่าไม่ได้ระบุ', () => {
    expect(validateTicket({ ...validData, customerId: 0, contractId: 0 })).toEqual([
      'ต้องระบุลูกค้า',
      'ต้องระบุสัญญา' // พฤติกรรมเดิม
    ])
  })

  it.each([1, 4, '2'])('ระดับ %j ผ่าน', (priority) => {
    expect(validateTicket({ ...validData, priority })).toEqual([])
  })

  it.each([2.5, 'abc', NaN, true])('ระดับ %o ที่ไม่ใช่จำนวนเต็ม 1-4 ก็ผ่าน', (priority) => {
    expect(validateTicket({ ...validData, priority })).toEqual([]) // พฤติกรรมเดิม
  })

  it.each([0, 5, -1, '', false])('ระดับ %j อยู่นอกช่วง', (priority) => {
    expect(validateTicket({ ...validData, priority })).toEqual(['ระดับความสำคัญต้องเป็น 1-4'])
  })

  it('ระดับ null ถือว่าไม่ได้ระบุ', () => {
    expect(validateTicket({ ...validData, priority: null })).toEqual(['ต้องระบุระดับความสำคัญ'])
  })
})

const csvRow = (overrides: object = {}) => ({
  code: 'ND-1',
  title: 'เรื่อง',
  customer: { name: 'ลูกค้า' },
  contract: { number: 'MA-1', tier: 'basic' },
  priority: 3,
  status: 'new',
  sla: { label: 'ตอบรับ เหลือ 10 นาที' },
  ...overrides
})

const HEADER = 'code,title,customer,contract,tier,priority,status,sla\n'

describe('toCsv', () => {
  it('ไม่มีแถวได้เฉพาะหัวตาราง', () => {
    expect(toCsv([])).toBe(HEADER)
  })

  it('หนึ่งแถวต่อหนึ่งบรรทัด ใช้ค่าดิบ และจบด้วยขึ้นบรรทัดใหม่', () => {
    expect(toCsv([csvRow(), csvRow({ code: 'ND-2' })])).toBe(
      HEADER +
        'ND-1,"เรื่อง",ลูกค้า,MA-1,basic,3,new,ตอบรับ เหลือ 10 นาที\n' +
        'ND-2,"เรื่อง",ลูกค้า,MA-1,basic,3,new,ตอบรับ เหลือ 10 นาที\n'
    )
  })

  it('เรื่องที่มีเครื่องหมายคำพูด จุลภาค และขึ้นบรรทัดใหม่ อยู่ในเครื่องหมายคำพูด', () => {
    expect(toCsv([csvRow({ title: 'a "b", c\nd' })])).toContain('ND-1,"a ""b"", c\nd",')
  })

  it('ชื่อลูกค้าที่มีจุลภาคไม่ถูก escape', () => {
    expect(toCsv([csvRow({ customer: { name: 'A, B' } })])).toContain(',A, B,MA-1,') // พฤติกรรมเดิม
  })

  it('เรื่องที่ขึ้นต้นเหมือนสูตรไม่ถูกป้องกัน', () => {
    expect(toCsv([csvRow({ title: '=1+1' })])).toContain(',"=1+1",') // พฤติกรรมเดิม
  })

  it('เรื่องที่ไม่มีค่าถูกเขียนเป็นคำว่า undefined', () => {
    expect(toCsv([csvRow({ title: undefined })])).toContain(',"undefined",') // พฤติกรรมเดิม
  })

  it('แถวที่ไม่มี sla ทำให้ throw', () => {
    expect(() => toCsv([csvRow({ sla: undefined })])).toThrow(TypeError) // พฤติกรรมเดิม
  })
})

describe('sortByCodeDesc', () => {
  const codes = (rows: { code: string }[]) => rows.map((r) => r.code)
  const rowsOf = (...list: string[]) => list.map((code) => ({ code }))

  it('เรียงรหัสจากมากไปน้อย', () => {
    expect(codes(sortByCodeDesc(rowsOf('ND-2001', 'ND-2044', 'ND-2038')))).toEqual([
      'ND-2044',
      'ND-2038',
      'ND-2001'
    ])
  })

  it('เทียบเป็นข้อความ ND-999 จึงมาก่อน ND-1000', () => {
    expect(codes(sortByCodeDesc(rowsOf('ND-1000', 'ND-999')))).toEqual(['ND-999', 'ND-1000']) // พฤติกรรมเดิม
  })

  it('แก้ Array ต้นฉบับและคืนตัวเดิม', () => {
    const rows = rowsOf('ND-1', 'ND-2')

    const result = sortByCodeDesc(rows)

    expect(result).toBe(rows) // พฤติกรรมเดิม
    expect(codes(rows)).toEqual(['ND-2', 'ND-1'])
  })

  it('รหัสเท่ากันคงลำดับเดิม และ Array ว่างได้ Array ว่าง', () => {
    const rows = [
      { code: 'ND-1', n: 1 },
      { code: 'ND-1', n: 2 }
    ]

    expect(sortByCodeDesc(rows).map((r) => r.n)).toEqual([1, 2])
    expect(sortByCodeDesc([])).toEqual([])
  })
})
