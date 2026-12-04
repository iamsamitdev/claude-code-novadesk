import type { TicketListItem } from './api'

export const TICKET_TABS = [
  { id: 'all', label: 'ทั้งหมด', matches: () => true },
  { id: 'risk', label: 'ใกล้เกิน SLA', matches: (t: TicketListItem) => t.sla.state === 'risk' },
  { id: 'breach', label: 'เกิน SLA', matches: (t: TicketListItem) => t.sla.state === 'breach' },
  { id: 'onsite', label: 'ต้องไปหน้างาน', matches: (t: TicketListItem) => t.requiresOnsite },
  {
    id: 'waiting',
    label: 'รอลูกค้า',
    matches: (t: TicketListItem) => t.status === 'waiting_customer'
  }
] as const

export type TicketTabId = (typeof TICKET_TABS)[number]['id']

export const filterByTab = (items: TicketListItem[], tabId: TicketTabId) =>
  items.filter(TICKET_TABS.find((tab) => tab.id === tabId)?.matches ?? (() => true))
