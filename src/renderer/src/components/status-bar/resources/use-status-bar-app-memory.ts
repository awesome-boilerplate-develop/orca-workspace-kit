import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useWindowActive } from '@/lib/window-activity/use-window-active'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'

export const STATUS_BAR_APP_MEMORY_POLL_MS = 30_000
// Why: lets a tick land on schedule while focus flapping inside one interval reuses the last sample.
const TICK_SLACK_MS = 2_000
const LIVE_SNAPSHOT_MAX_AGE_MS = 5_000

type ChipPoll = { bytes: number; startedAtMono: number }
type AdoptedTotal = { bytes: number; receivedAtMono: number; poll: ChipPoll }

function usableBytes(total: number | null): number | null {
  return typeof total === 'number' && Number.isFinite(total) && total > 0 ? total : null
}

/** Orca app memory for the status bar. The timer exists only while this window is focused,
 *  shown and not minimized (as main reports it); disabled, nothing subscribes or polls. */
export function useStatusBarAppMemory(
  enabled: boolean,
  liveBytes?: number,
  receivedAtMono?: number
): number | null {
  const active = useWindowActive(enabled)
  const [poll, setPoll] = useState<ChipPoll | null>(null)
  const [adopted, setAdopted] = useState<AdoptedTotal | null>(null)
  // generation is bumped on disable so an answer from before can't repaint a stale value.
  const samplingRef = useRef({ sampledAt: -Infinity, generation: 0 })

  // Why render-time: clearing in an effect would paint the old value for a frame.
  if (!enabled && (poll || adopted)) {
    setPoll(null)
    setAdopted(null)
  }
  useEffect(() => {
    if (!enabled) {
      return
    }
    const sampling = samplingRef.current
    return () => {
      sampling.generation++
      sampling.sampledAt = -Infinity
    }
  }, [enabled])

  useEffect(() => {
    if (!active) {
      return
    }
    const sampling = samplingRef.current
    const sampleIfStale = (): void => {
      const startedAtMono = performance.now()
      if (startedAtMono - sampling.sampledAt < STATUS_BAR_APP_MEMORY_POLL_MS - TICK_SLACK_MS) {
        return
      }
      sampling.sampledAt = startedAtMono
      const requestGeneration = sampling.generation
      void window.api.memory
        .getAppMemoryTotal()
        .then((total) => {
          const bytes = usableBytes(total)
          if (bytes !== null && sampling.generation === requestGeneration) {
            setPoll((previous) =>
              previous && previous.startedAtMono > startedAtMono
                ? previous
                : { bytes, startedAtMono }
            )
          }
        })
        .catch(() => {})
    }
    return installWindowVisibilityInterval({
      run: sampleIfStale,
      intervalMs: STATUS_BAR_APP_MEMORY_POLL_MS
    })
  }, [active])

  useLayoutEffect(() => {
    const bytes = usableBytes(liveBytes ?? null)
    if (!enabled || !poll || bytes === null || receivedAtMono === undefined) {
      return
    }
    const age = performance.now() - receivedAtMono
    if (age >= 0 && age <= LIVE_SNAPSHOT_MAX_AGE_MS) {
      setAdopted({ bytes, receivedAtMono, poll })
    }
  }, [enabled, liveBytes, poll, receivedAtMono])

  if (!enabled || !poll) {
    return null
  }
  // Keep the live value through close until a later chip poll replaces it.
  if (adopted && (adopted.poll === poll || poll.startedAtMono <= adopted.receivedAtMono)) {
    return adopted.bytes
  }
  return poll.bytes
}
