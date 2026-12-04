import { and, asc, eq, ne, or, sql } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import type { Db } from '../../db/client'
import { contracts, customers, engineers, sites, ticketEvents, tickets } from '../../db/schema'
import { notFound, unprocessable } from '../../lib/errors'
import { formatThaiDate, toBangkokDate } from '../../lib/thai-date'
import { calcSla } from '../../legacy/sla'
import { toTicketRow } from '../../legacy/ticket-utils'
import { isContractActive } from '../contracts/contract-service'
import { nextTicketCodeSql } from './ticket-code'
import type { CreateTicketInput, ListTicketsQuery } from './ticket-schema'
import { sortBySla } from './ticket-sort'

const ticketRows = (db: Db) =>
  db
    .select({ ticket: tickets, customer: customers, contract: contracts, engineer: engineers })
    .from(tickets)
    .innerJoin(customers, eq(tickets.customerId, customers.id))
    .innerJoin(contracts, eq(tickets.contractId, contracts.id))
    .leftJoin(engineers, eq(tickets.engineerId, engineers.id))

const containsText = (column: SQLiteColumn, text: string) => {
  const pattern = `%${text.replace(/[\\%_]/g, '\\$&')}%`
  return sql`${column} like ${pattern} escape '\\'`
}

/** รายการ Ticket ตามคำค้นและตัวกรอง ถ้าไม่ระบุสถานะจะคืนเฉพาะที่ยังไม่ปิด */
export const listTickets = async (db: Db, now: Date, filter: ListTicketsQuery = {}) => {
  const { q, status, tier, customerId } = filter
  const rows = await ticketRows(db).where(
    and(
      status ? eq(tickets.status, status) : ne(tickets.status, 'resolved'),
      tier ? eq(contracts.tier, tier) : undefined,
      customerId ? eq(tickets.customerId, customerId) : undefined,
      q
        ? or(
            containsText(tickets.code, q),
            containsText(tickets.title, q),
            containsText(customers.name, q),
            containsText(contracts.number, q)
          )
        : undefined
    )
  )
  return sortBySla(rows.map((row) => toTicketRow(row, now)))
}

/** สัญญาต้องมีอยู่ เป็นของลูกค้าที่เลือก และใช้งานอยู่ ณ วันที่รับแจ้ง (เวลาประเทศไทย) */
const requireUsableContract = async (db: Db, input: CreateTicketInput, now: Date) => {
  const [contract] = await db.select().from(contracts).where(eq(contracts.id, input.contractId))
  if (!contract) {
    throw unprocessable('CONTRACT_NOT_FOUND', 'บันทึกไม่ได้ ไม่พบสัญญาที่เลือก เลือกสัญญาใหม่อีกครั้ง')
  }
  if (contract.customerId !== input.customerId) {
    throw unprocessable(
      'CONTRACT_CUSTOMER_MISMATCH',
      `บันทึกไม่ได้ สัญญา ${contract.number} ไม่ใช่ของลูกค้าที่เลือก เลือกสัญญาของลูกค้ารายนี้`
    )
  }
  const today = toBangkokDate(now)
  if (!isContractActive(contract, today)) {
    if (today > contract.endDate) {
      throw unprocessable(
        'CONTRACT_EXPIRED',
        `บันทึกไม่ได้ สัญญา ${contract.number} สิ้นสุดแล้วเมื่อ ${formatThaiDate(contract.endDate)} เลือกสัญญาที่ยังใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า`
      )
    }
    throw unprocessable(
      'CONTRACT_NOT_STARTED',
      `บันทึกไม่ได้ สัญญา ${contract.number} จะเริ่มวันที่ ${formatThaiDate(contract.startDate)} เลือกสัญญาที่ใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า`
    )
  }
  return contract
}

const requireCustomerSite = async (db: Db, siteId: string, customerId: string) => {
  const [site] = await db.select().from(sites).where(eq(sites.id, siteId))
  if (site?.customerId !== customerId) {
    throw unprocessable('SITE_CUSTOMER_MISMATCH', 'บันทึกไม่ได้ หน้างานไม่ใช่ของลูกค้าที่เลือก เลือกหน้างานใหม่')
  }
}

/** สร้าง Ticket สถานะ new พร้อมเวลารับแจ้ง และบันทึกเหตุการณ์ "รับแจ้งเหตุ" */
export const createTicket = async (db: Db, input: CreateTicketInput, now: Date) => {
  const contract = await requireUsableContract(db, input, now)
  if (input.siteId) await requireCustomerSite(db, input.siteId, input.customerId)

  const reportedAt = now.toISOString()
  const [ticket] = await db
    .insert(tickets)
    .values({
      code: nextTicketCodeSql,
      customerId: input.customerId,
      contractId: input.contractId,
      siteId: input.siteId ?? null,
      title: input.title,
      description: input.description ?? '',
      priority: input.priority,
      channel: input.channel,
      requiresOnsite: input.requiresOnsite,
      status: 'new',
      reportedAt
    })
    .returning()
  if (!ticket) throw new Error('บันทึก Ticket ไม่สำเร็จ')

  await db.insert(ticketEvents).values({
    ticketId: ticket.id,
    kind: 'system',
    author: 'ระบบ',
    body: `รับแจ้งเหตุ ${ticket.code}`,
    createdAt: reportedAt
  })

  return { ...ticket, contract }
}

/** รายละเอียด Ticket พร้อมลูกค้า สัญญา หน้างาน ช่าง SLA และประวัติ */
export const getTicketByCode = async (db: Db, code: string, now: Date) => {
  const [row] = await ticketRows(db).where(eq(tickets.code, code))
  if (!row) throw notFound(`ไม่พบ Ticket ${code} ตรวจเลข Ticket อีกครั้ง`)

  const [site] = row.ticket.siteId
    ? await db.select().from(sites).where(eq(sites.id, row.ticket.siteId))
    : []
  const events = await db
    .select()
    .from(ticketEvents)
    .where(eq(ticketEvents.ticketId, row.ticket.id))
    .orderBy(asc(ticketEvents.createdAt), asc(ticketEvents.id))

  return {
    ...row.ticket,
    customer: row.customer,
    contract: row.contract,
    site: site ?? null,
    engineer: row.engineer,
    sla: calcSla(row.ticket, row.contract.tier, now),
    events
  }
}
