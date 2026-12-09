import { useEffect, useSyncExternalStore } from 'react'

// The mounted list's card count, for the workspace tab's "Worktrees · N" header (spec S7).
let listedCount: number | null = null
const listeners = new Set<() => void>()

function publish(next: number | null): void {
  if (next !== listedCount) {
    listedCount = next
    listeners.forEach((listener) => listener())
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** WorktreeList reports how many worktree cards it lists; null once it unmounts. */
export function useReportListedWorktreeCount(count: number): void {
  useEffect(() => publish(count), [count])
  useEffect(() => () => publish(null), [])
}

export function useListedWorktreeCount(): number | null {
  return useSyncExternalStore(subscribe, () => listedCount)
}
