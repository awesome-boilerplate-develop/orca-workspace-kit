import type React from 'react'
import { cn } from '@/lib/class-names'

const RING_THICKNESS = '2.5px'

/**
 * A ring split green (set up) and yellow (skipped), hollow in the middle so it sits on any row background. The
 * full size carries "set up/total"; the mini one marks a done step's corner. Decorative: the row's label says it.
 */
export function StepPartsRing({
  setUpCount,
  total,
  mini
}: {
  setUpCount: number
  total: number
  mini?: boolean
}): React.JSX.Element {
  const split = (setUpCount / total) * 100
  return (
    <span
      aria-hidden
      data-step-parts-ring=""
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full',
        mini ? 'absolute -top-1 -right-1.5 size-[11px] ring-2 ring-background' : 'relative size-6'
      )}
    >
      <span
        className="absolute inset-0 rounded-full"
        style={{
          background: `conic-gradient(var(--status-success) 0 ${split}%, var(--status-warning) ${split}% 100%)`,
          mask: `radial-gradient(farthest-side, transparent calc(100% - ${RING_THICKNESS}), #000 calc(100% - ${RING_THICKNESS}))`
        }}
      />
      {mini ? null : (
        <span className="relative text-3xs font-bold tracking-tighter tabular-nums">
          {setUpCount}/{total}
        </span>
      )}
    </span>
  )
}
