import { useEffect, useState } from 'react'

/** The current time, refreshed each minute, so "updated 4 minutes ago" stays true while the board is open. */
export function useBoardClock(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  return now
}
