import { ChevronDown } from 'lucide-react'
import type { ContractTier, Customer } from '../lib/api'
import { TIER_LABELS } from '../lib/labels'

type SelectProps = {
  name: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}

const FilterSelect = ({ name, value, options, onChange }: SelectProps) => (
  <span className="relative inline-flex items-center">
    <select
      aria-label={`กรองตาม${name}`}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="field-sizing-content appearance-none rounded-sm border border-line-strong bg-surface py-1 pr-7 pl-2.5 text-sm hover:bg-paper"
    >
      <option value="">{name}: ทั้งหมด</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {name}: {option.label}
        </option>
      ))}
    </select>
    <ChevronDown
      aria-hidden="true"
      className="pointer-events-none absolute right-2 size-3.5 text-ink-2"
    />
  </span>
)

type Props = {
  customers: Customer[]
  customerId: string
  tier: ContractTier | ''
  onCustomer: (id: string) => void
  onTier: (tier: ContractTier | '') => void
}

export const TicketFilters = ({ customers, customerId, tier, onCustomer, onTier }: Props) => (
  <div className="flex items-center gap-2">
    <FilterSelect
      name="ลูกค้า"
      value={customerId}
      options={customers.map((c) => ({ value: c.id, label: c.name }))}
      onChange={onCustomer}
    />
    <FilterSelect
      name="สัญญา"
      value={tier}
      options={Object.entries(TIER_LABELS).map(([value, label]) => ({ value, label }))}
      onChange={(value) => onTier(value as ContractTier | '')}
    />
    <span className="ml-auto text-sm text-ink-2">เรียงตาม: เวลาที่เหลือของ SLA (น้อยไปมาก)</span>
  </div>
)
