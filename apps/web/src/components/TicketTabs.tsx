import type { TicketListItem } from '../lib/api'
import { TICKET_TABS, filterByTab, type TicketTabId } from '../lib/ticket-tabs'

type Props = {
  items: TicketListItem[]
  active: TicketTabId
  onChange: (tab: TicketTabId) => void
}

export const TicketTabs = ({ items, active, onChange }: Props) => (
  <div role="group" aria-label="กลุ่ม Ticket" className="flex gap-1 border-b border-line">
    {TICKET_TABS.map((tab) => (
      <button
        key={tab.id}
        type="button"
        aria-pressed={tab.id === active}
        onClick={() => onChange(tab.id)}
        className={`-mb-px border-b-2 px-3 py-2 ${
          tab.id === active
            ? 'border-brand font-semibold text-ink'
            : 'border-transparent text-ink-2 hover:text-ink'
        }`}
      >
        {tab.label}
        <span className="ml-1 text-ink-2 tabular-nums">{filterByTab(items, tab.id).length}</span>
      </button>
    ))}
  </div>
)
