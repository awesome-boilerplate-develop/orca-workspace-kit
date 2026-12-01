import { useEffect, useMemo } from 'react'
import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import type { WorktreePurgeTarget } from '@/store/slices/worktrees/teardown/worktree-purge-target'
import { worktreePurgeClosedFileIds } from '@/store/slices/worktrees/teardown/worktree-purge-closed-files'
import {
  flushRemovalPendingEdits,
  lastViewUnsavedFiles
} from '@/components/editor/save/flush/removal-unsaved-editor-files'
import { runAfterEditorFramesFlush } from '@/components/editor/save/flush/editor-pending-flush'

function collectRemovalUnsavedFiles(
  openFiles: AppState['openFiles'],
  editorDrafts: AppState['editorDrafts'],
  targets: readonly WorktreePurgeTarget[]
): ReturnType<typeof lastViewUnsavedFiles> {
  const state = { ...useAppStore.getState(), openFiles, editorDrafts }
  return lastViewUnsavedFiles(state, worktreePurgeClosedFileIds(state, targets))
}

/**
 * Unsaved editor files a removal would discard. Memoize targets so the set stays stable. `inspectOnly` reads the
 * list without flushing delayed editors, for a caller that flushes only after the user confirms.
 */
export function useRemovalUnsavedFiles(
  targets: readonly WorktreePurgeTarget[],
  enabled: boolean,
  inspectOnly = false
): ReturnType<typeof lastViewUnsavedFiles> {
  const openFiles = useAppStore((s) => (enabled ? s.openFiles : null))
  const editorDrafts = useAppStore((s) => (enabled ? s.editorDrafts : null))

  useEffect(() => {
    if (enabled && !inspectOnly) {
      // Flush delayed typing so this list includes the latest unsaved drafts.
      const state = useAppStore.getState()
      const fileIds = worktreePurgeClosedFileIds(state, targets)
      flushRemovalPendingEdits(state, fileIds)
      // Custom editor frames answer asynchronously; the list re-renders when their edits land.
      runAfterEditorFramesFlush(state, fileIds, () => {})
    }
  }, [enabled, inspectOnly, targets])

  return useMemo(() => {
    if (!openFiles || !editorDrafts) {
      return []
    }
    return collectRemovalUnsavedFiles(openFiles, editorDrafts, targets)
  }, [editorDrafts, openFiles, targets])
}
