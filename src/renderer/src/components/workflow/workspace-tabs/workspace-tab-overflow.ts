/** Matches the tab's `min-w-36` (tabs touch, like Orca's strip) and the 28px » button with its `gap-1`. */
const TAB_MIN_WIDTH = 144
const TAB_GAP = 0
const OVERFLOW_BUTTON_WIDTH = 28 + 4

/**
 * Tabs shrink to their minimum first; what still does not fit goes to the » menu. The active tab always stays in
 * the row, taking the last visible slot when it would otherwise overflow (spec 3).
 */
export function splitOverflowingTabs<T extends { repoId: string }>(
  tabs: readonly T[],
  activeRepoId: string | null,
  availableWidth: number
): { visible: T[]; overflow: T[] } {
  const fits = (width: number): number =>
    Math.max(1, Math.floor((width + TAB_GAP) / (TAB_MIN_WIDTH + TAB_GAP)))
  if (availableWidth <= 0 || tabs.length <= fits(availableWidth)) {
    return { visible: [...tabs], overflow: [] }
  }
  const count = fits(availableWidth - OVERFLOW_BUTTON_WIDTH - TAB_GAP)
  const visible = tabs.slice(0, count)
  const active = activeRepoId ? tabs.find((tab) => tab.repoId === activeRepoId) : undefined
  if (active && !visible.includes(active)) {
    visible[visible.length - 1] = active
  }
  return { visible, overflow: tabs.filter((tab) => !visible.includes(tab)) }
}
