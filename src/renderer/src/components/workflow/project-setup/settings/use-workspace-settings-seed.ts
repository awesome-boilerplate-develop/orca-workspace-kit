import { useCallback, useEffect, useState } from 'react'
import type { WorkspaceSettingsBaseline } from '../../../../../../shared/workflow/workspace-setup-session'
import { readWorkspaceSettingsSeed } from '../engine/workspace-settings-seed'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'

export type WorkspaceSettingsSeedState = {
  /** The saved settings as read last; kept while a re-read runs or fails. */
  seed: WorkspaceSettingsBaseline | null
  error: string | null
  /** A read is in flight: the shown seed may be older than the file (after a background Apply, say). */
  reading: boolean
  reload: () => void
  /** A read the caller already made (after Apply), shown at once instead of waiting for the next one. */
  replace: (seed: WorkspaceSettingsBaseline) => void
}

/** Same saved file and the same checked-out branches: nothing downstream needs to re-read. */
function sameSeed(
  current: WorkspaceSettingsBaseline | null,
  next: WorkspaceSettingsBaseline
): boolean {
  return (
    current?.instructionsSignature === next.instructionsSignature &&
    current.draft.repos.length === next.draft.repos.length &&
    current.draft.repos.every((repo, index) => repo.branch === next.draft.repos[index]?.branch)
  )
}

/**
 * Reads `.workspace/instructions.md` into the settings draft on open, whenever `refreshKey` changes (a new snapshot,
 * the page shown again) and on `reload`. An unchanged file keeps the same seed object, so nothing downstream re-reads.
 */
export function useWorkspaceSettingsSeed(
  /** Memoized by the caller: a new object means another root. */
  root: WorkspaceSetupRoot | null,
  refreshKey: unknown
): WorkspaceSettingsSeedState {
  const [seed, setSeed] = useState<WorkspaceSettingsBaseline | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [generation, setGeneration] = useState(0)
  const [reading, setReading] = useState(false)
  useEffect(() => {
    if (!root) {
      return
    }
    let live = true
    setReading(true)
    void readWorkspaceSettingsSeed(root)
      .finally(() => live && setReading(false))
      .then(
        (read) => {
          if (!live) {
            return
          }
          setError(read ? null : 'unreadable')
          if (read) {
            setSeed((current) => (sameSeed(current, read) ? current : read))
          }
        },
        (failure: unknown) => {
          if (live) {
            setError(failure instanceof Error ? failure.message : String(failure))
          }
        }
      )
    return () => {
      live = false
    }
  }, [root, generation, refreshKey])
  const reload = useCallback(() => setGeneration((value) => value + 1), [])
  const replace = useCallback((next: WorkspaceSettingsBaseline) => {
    setError(null)
    setSeed((current) => (sameSeed(current, next) ? current : next))
  }, [])
  return { seed, error, reading, reload, replace }
}
