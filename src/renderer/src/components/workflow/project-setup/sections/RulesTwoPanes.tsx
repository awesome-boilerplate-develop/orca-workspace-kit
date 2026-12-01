import type React from 'react'
import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/class-names'

/** Narrower than this the panes stack (the result first); wider, they sit side by side 50/50. */
const SIDE_BY_SIDE_MIN_PX = 460

/**
 * The Rules step's two panes (3.5), wizard and settings page alike: the chat on the left and the result on the
 * right, or stacked with the result first. The DOM follows what is on screen, so Tab moves in visual order; keyed
 * children move without remounting when the layout switches.
 */
export function RulesTwoPanes({
  chat,
  result,
  className
}: {
  chat: React.ReactNode
  result: React.ReactNode
  className?: string
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(true)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) {
      return undefined
    }
    const measure = (): void => setWide(element.clientWidth >= SIDE_BY_SIDE_MIN_PX)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const panes = [
    <div
      key="chat"
      className={cn('flex min-h-0 min-w-0 flex-col', wide ? 'flex-1 basis-0' : 'min-h-80 flex-1')}
      data-setup-rules-chat-pane
    >
      {chat}
    </div>,
    <div
      key="result"
      className={cn(
        'flex min-h-0 min-w-0 flex-col',
        wide ? 'flex-1 basis-0' : 'max-h-[45%] min-h-48'
      )}
      data-setup-rules-result-pane
    >
      {result}
    </div>
  ]
  return (
    <div
      ref={ref}
      className={cn('flex min-h-0 gap-4', wide ? 'flex-row' : 'flex-col', className)}
      data-setup-rules-panes={wide ? 'side-by-side' : 'stacked'}
    >
      {wide ? panes : panes.toReversed()}
    </div>
  )
}
