import type React from 'react'
import { useEffect, useId, useRef } from 'react'
import { useAppStateViewActive } from '@/store/retained-views/app-state-view'
import { useShownOnScreen } from './wizard/use-shown-on-screen'
import { enterSetupSurface, leaveSetupSurface } from './setup-right-panel-collapse'

/** Wraps Project Setup (wizard or settings page): the app's right panel steps aside while it is on screen. */
export function SetupRightPanelGuard({
  children
}: {
  children: React.ReactNode
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const owner = useId()
  const laidOut = useShownOnScreen(ref)
  const viewActive = useAppStateViewActive()
  const shown = laidOut && viewActive
  useEffect(() => {
    if (!shown) {
      return
    }
    enterSetupSurface(owner)
    return () => leaveSetupSurface(owner)
  }, [owner, shown])
  return (
    <div ref={ref} className="h-full min-h-0">
      {children}
    </div>
  )
}
