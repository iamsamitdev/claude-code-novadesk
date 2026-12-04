import { useEffect } from 'react'

export const Toast = ({ message, onDone }: { message: string; onDone: () => void }) => {
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(onDone, 5000)
    return () => clearTimeout(timer)
  }, [message, onDone])

  return (
    <div role="status" className="fixed right-6 bottom-6">
      {message && <p className="rounded-md bg-ink px-4 py-3 text-surface">{message}</p>}
    </div>
  )
}
