import { useEffect, useState } from 'react'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'

/** The current time, refreshed each minute while the window is visible, so "updated 4 minutes ago" stays true. */
export function useBoardClock(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(
    () =>
      installWindowVisibilityInterval({
        run: () => setNow(Date.now()),
        intervalMs: 60_000,
        slowWhileUnfocused: true
      }),
    []
  )
  return now
}
