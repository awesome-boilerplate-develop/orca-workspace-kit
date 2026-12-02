import { useAppStore } from '@/store'

type Visit = {
  owners: Set<string>
  /** Whether the panel was open when Project Setup came on screen. */
  wasOpen: boolean
  /** The member (or another feature) moved the panel during the visit: their choice stands. */
  overridden: boolean
  stopWatching: () => void
}

let visit: Visit | null = null

/**
 * Project Setup needs the width: while it is on screen the right panel is collapsed through the ordinary open state,
 * and handed back on leaving unless the member toggled it meanwhile. The panel's saved preference is never touched.
 * Several setup screens can be shown in a row (workspace to workspace): one visit lasts until none is shown.
 */
export function enterSetupSurface(owner: string): void {
  if (visit) {
    visit.owners.add(owner)
    return
  }
  const store = useAppStore
  const wasOpen = store.getState().rightSidebarOpen
  const next: Visit = {
    owners: new Set([owner]),
    wasOpen,
    overridden: false,
    stopWatching: () => {}
  }
  visit = next
  if (!wasOpen) {
    return
  }
  store.setState({ rightSidebarOpen: false, rightSidebarOpenSaved: true })
  next.stopWatching = store.subscribe((state) => {
    if (state.rightSidebarOpen && !next.overridden) {
      next.overridden = true
      // From here the panel's state is the member's again, so it is saved like any other toggle.
      store.setState({ rightSidebarOpenSaved: null })
    }
  })
}

export function leaveSetupSurface(owner: string): void {
  const current = visit
  if (!current) {
    return
  }
  current.owners.delete(owner)
  if (current.owners.size > 0) {
    return
  }
  visit = null
  current.stopWatching()
  const store = useAppStore
  if (current.wasOpen && !current.overridden && !store.getState().rightSidebarOpen) {
    store.setState({ rightSidebarOpen: true, rightSidebarOpenSaved: null })
  } else if (current.wasOpen && !current.overridden) {
    store.setState({ rightSidebarOpenSaved: null })
  }
}
