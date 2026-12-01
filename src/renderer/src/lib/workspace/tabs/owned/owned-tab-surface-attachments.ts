import { useCallback, useSyncExternalStore } from 'react'

// Owned tabs shown by their owner's surface. The pane overlay layers read this instead of group
// selection: an attached owned tab is shown, anchored to the surface; a detached one stays mounted
// (or parks) like any hidden tab, so its transcript, draft and process outlive the surface.
// One surface draws a tab at a time: the latest mount takes over, and an earlier one still mounted
// gets it back when the latest leaves.

const leases = new Map<string, symbol[]>()
const focused = new Set<string>()
const subscribers = new Set<() => void>()
let attachedSnapshot: ReadonlySet<string> = new Set()
let focusedSnapshot: ReadonlySet<string> = new Set()
let stopFocusTracking: (() => void) | null = null

const PANE_SELECTOR =
  '[data-structured-agent-session-overlay-tab-id],[data-terminal-overlay-tab-id]'

function publish(): void {
  attachedSnapshot = new Set(leases.keys())
  focusedSnapshot = new Set([...focused].filter((tabId) => leases.has(tabId)))
  for (const subscriber of subscribers) {
    subscriber()
  }
}

/** The pane the user acts in takes focus; acting anywhere else hands it back to the page. */
function trackFocus(event: Event): void {
  const pane = event.target instanceof Element ? event.target.closest(PANE_SELECTOR) : null
  const tabId =
    pane?.getAttribute('data-structured-agent-session-overlay-tab-id') ??
    pane?.getAttribute('data-terminal-overlay-tab-id') ??
    null
  const next = tabId && leases.has(tabId) ? tabId : null
  if (focused.size === (next ? 1 : 0) && (!next || focused.has(next))) {
    return
  }
  focused.clear()
  if (next) {
    focused.add(next)
  }
  publish()
}

function ensureFocusTracking(): void {
  if (stopFocusTracking || typeof document === 'undefined') {
    return
  }
  document.addEventListener('focusin', trackFocus, true)
  document.addEventListener('pointerdown', trackFocus, true)
  stopFocusTracking = () => {
    document.removeEventListener('focusin', trackFocus, true)
    document.removeEventListener('pointerdown', trackFocus, true)
  }
}

/** Shows the owned tab in the calling surface until the returned release runs. */
export function acquireOwnedTabSurface(tabId: string): { token: symbol; release: () => void } {
  const token = Symbol(tabId)
  leases.set(tabId, [...(leases.get(tabId) ?? []), token])
  ensureFocusTracking()
  publish()
  let released = false
  return {
    token,
    release: () => {
      if (released) {
        return
      }
      released = true
      const rest = (leases.get(tabId) ?? []).filter((entry) => entry !== token)
      if (rest.length > 0) {
        leases.set(tabId, rest)
      } else {
        leases.delete(tabId)
        focused.delete(tabId)
      }
      if (leases.size === 0) {
        stopFocusTracking?.()
        stopFocusTracking = null
      }
      publish()
    }
  }
}

/** The owner asks its pane to take keyboard focus (e.g. after Send answers). */
export function focusOwnedTabSurface(tabId: string): void {
  if (!leases.has(tabId) || (focused.size === 1 && focused.has(tabId))) {
    return
  }
  focused.clear()
  focused.add(tabId)
  publish()
}

function subscribe(onChange: () => void): () => void {
  subscribers.add(onChange)
  return () => {
    subscribers.delete(onChange)
  }
}

export function useAttachedOwnedTabIds(): ReadonlySet<string> {
  const read = useCallback(() => attachedSnapshot, [])
  return useSyncExternalStore(subscribe, read, read)
}

export function useFocusedOwnedTabIds(): ReadonlySet<string> {
  const read = useCallback(() => focusedSnapshot, [])
  return useSyncExternalStore(subscribe, read, read)
}

/** Whether this surface's lease currently draws the tab. */
export function useOwnedTabSurfaceHolds(tabId: string, token: symbol | null): boolean {
  const read = useCallback(
    () => token !== null && leases.get(tabId)?.at(-1) === token,
    [tabId, token]
  )
  return useSyncExternalStore(subscribe, read, read)
}
