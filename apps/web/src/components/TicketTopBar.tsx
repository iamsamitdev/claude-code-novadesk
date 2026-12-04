import { Plus, Search } from 'lucide-react'
import { useEffect, useRef } from 'react'

type Props = { search: string; onSearch: (value: string) => void; onNewTicket: () => void }

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

export const TicketTopBar = ({ search, onSearch, onNewTicket }: Props) => {
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      // event.code รองรับแป้นพิมพ์ภาษาไทย ซึ่งปุ่ม / ให้ตัวอักษรอื่น
      const isSlash = event.key === '/' || (event.code === 'Slash' && !event.shiftKey)
      if (!isSlash || event.ctrlKey || event.metaKey || event.altKey) return
      if (isTyping(event.target) || document.querySelector('dialog[open]')) return
      event.preventDefault()
      input.current?.focus()
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])

  return (
    <header className="flex items-center gap-4 border-b border-line bg-surface px-8 py-3">
      <label className="flex max-w-[480px] flex-1 items-center gap-2 rounded-sm border border-line-strong bg-paper px-3 py-1.5 focus-within:ring-3 focus-within:ring-brand/35">
        <Search aria-hidden="true" className="size-4 text-ink-2" />
        <input
          ref={input}
          type="search"
          value={search}
          maxLength={200}
          onChange={(event) => onSearch(event.target.value)}
          aria-label="ค้นหา Ticket"
          aria-keyshortcuts="/"
          placeholder="ค้นหาเลข Ticket, เรื่อง, ลูกค้า หรือเลขสัญญา"
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3 focus-visible:ring-0"
        />
        <kbd
          aria-hidden="true"
          className="rounded-sm border border-line-strong bg-surface px-1.5 font-sans text-xs text-ink-2"
        >
          /
        </kbd>
      </label>
      <button
        type="button"
        onClick={onNewTicket}
        className="inline-flex items-center gap-1.5 rounded-sm border border-brand bg-brand px-3.5 py-1.5 font-medium text-surface hover:bg-brand-hover"
      >
        <Plus aria-hidden="true" className="size-4" />
        รับแจ้งเหตุ
      </button>
    </header>
  )
}
