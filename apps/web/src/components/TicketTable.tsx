import type { SlaState, TicketListItem } from '../lib/api'
import { EngineerCell } from './EngineerCell'
import { SlaFuse } from './SlaFuse'
import { PriorityBars, StatusLabel, TierBadge } from './TicketBadges'

// เส้นสีด้านซ้ายเฉพาะแถวที่ใกล้เกินหรือเกิน SLA
const ROW_STRIPES: Record<SlaState, string> = {
  ok: '',
  paused: '',
  risk: 'shadow-[inset_3px_0_0_var(--color-sla-risk)]',
  breach: 'shadow-[inset_3px_0_0_var(--color-sla-breach)]'
}

const COLUMNS = [
  { label: 'Ticket', width: 'w-[84px]' },
  { label: 'เรื่องและลูกค้า', width: '' },
  { label: 'สัญญา', width: 'w-[86px]' },
  { label: 'ระดับ', width: 'w-[76px]' },
  { label: 'สถานะ', width: 'w-[150px]' },
  { label: 'ช่าง', width: 'w-[150px]' },
  { label: 'SLA ขั้นถัดไป', width: 'w-[312px]' }
]

export const TicketTable = ({ items }: { items: TicketListItem[] }) => (
  <table className="w-full border-collapse text-left">
    <thead className="text-sm text-ink-2">
      <tr className="border-b border-line">
        {COLUMNS.map((column) => (
          <th key={column.label} className={`px-3 py-2 font-medium ${column.width}`}>
            {column.label}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>
      {items.map((ticket) => (
        <tr
          key={ticket.id}
          className={`border-b border-line last:border-b-0 hover:bg-row-hover ${ROW_STRIPES[ticket.sla.state]}`}
        >
          <td className="px-3 py-3 text-sm whitespace-nowrap text-ink-2">{ticket.code}</td>
          <td className="px-3 py-3 wrap-anywhere">
            <div className="font-medium">{ticket.title}</div>
            <span className="text-sm text-ink-2">{ticket.customer.name}</span>
          </td>
          <td className="px-3 py-3">
            <TierBadge tier={ticket.contract.tier} label={ticket.contract.tierLabel} />
          </td>
          <td className="px-3 py-3">
            <PriorityBars level={ticket.priority} />
          </td>
          <td className="px-3 py-3 whitespace-nowrap">
            <StatusLabel status={ticket.status} label={ticket.statusLabel} />
          </td>
          <td className="px-3 py-3">
            <EngineerCell engineer={ticket.engineer} />
          </td>
          <td className="px-3 py-3">
            <SlaFuse {...ticket.sla} />
          </td>
        </tr>
      ))}
    </tbody>
  </table>
)
