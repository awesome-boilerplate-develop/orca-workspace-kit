import { useCallback, useEffect, useRef, useState } from 'react'
import { useAppStore } from '@/store/index'
import { translate } from '@/i18n/i18n'
import {
  resolveWorkspaceSetupState,
  type WorkspaceSetupState
} from '../../../../../shared/workflow/workspace-setup-state'
import type { WorkflowWorkspaceRoot } from '../menu/active-workflow-workspace'
import { workspaceRootFileContext } from './workspace-root-scope'
import {
  instructionsStatus,
  loadWorkspaceKitSnapshot,
  unavailableSnapshot,
  type WorkspaceKitSnapshot
} from './workspace-kit-snapshot'

type SnapshotRead = { key: string; generation: number; snapshot: WorkspaceKitSnapshot }

/** Focus re-reads are skipped this soon after a read: each one costs a request per kit file on a remote host. */
const FOCUS_REREAD_MIN_INTERVAL_MS = 5_000

export type WorkspaceKitSnapshotState = {
  /** Null while the first read of this root on this host runs. */
  snapshot: WorkspaceKitSnapshot | null
  /** A re-read is in flight; the previous snapshot stays on screen meanwhile. */
  reloading: boolean
  reload: () => void
}

/** Reads the root's kit files on open, on `reload` and when the window regains focus. */
export function useWorkspaceKitSnapshot(
  root: Pick<WorkflowWorkspaceRoot, 'rootWorktreeId' | 'rootPath' | 'executionHostId'> | null
): WorkspaceKitSnapshotState {
  const [read, setRead] = useState<SnapshotRead | null>(null)
  const [generation, setGeneration] = useState(0)
  // When the last read settled; null while one runs.
  const lastReadAtRef = useRef<number | null>(null)
  const rootWorktreeId = root?.rootWorktreeId ?? null
  const rootPath = root?.rootPath ?? null
  const executionHostId = root?.executionHostId ?? null
  // The host is part of the key: a same-id twin on another host must never show this one's files.
  const key = `${executionHostId ?? ''}\0${rootWorktreeId ?? ''}\0${rootPath ?? ''}`
  useEffect(() => {
    if (!rootWorktreeId || !rootPath || !executionHostId) {
      return
    }
    let current = true
    lastReadAtRef.current = null
    const context = workspaceRootFileContext({ rootWorktreeId, rootPath, executionHostId })
    const load = context
      ? loadWorkspaceKitSnapshot(context, rootPath)
      : Promise.resolve(
          unavailableSnapshot(
            translate(
              'workflow.workspace.hostUnresolved',
              'Aurox cannot reach the host of this workspace.'
            )
          )
        )
    void load
      .catch((error: unknown) =>
        unavailableSnapshot(error instanceof Error ? error.message : String(error))
      )
      .then((snapshot) => {
        if (current) {
          lastReadAtRef.current = Date.now()
          setRead({ key, generation, snapshot })
        }
      })
    return () => {
      current = false
    }
  }, [executionHostId, generation, key, rootPath, rootWorktreeId])
  const reload = useCallback(() => setGeneration((value) => value + 1), [])
  useEffect(() => {
    // Files edited in another app or tab show up when the user comes back, unless a read is running or just ran.
    const onFocus = (): void => {
      const lastReadAt = lastReadAtRef.current
      if (lastReadAt !== null && Date.now() - lastReadAt >= FOCUS_REREAD_MIN_INTERVAL_MS) {
        reload()
      }
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [reload])
  const snapshot = read?.key === key ? read.snapshot : null
  return { snapshot, reloading: snapshot !== null && read?.generation !== generation, reload }
}

/**
 * Set up or not, plus any unfinished guided setup for the workspace. Publishes what the read found for the tab
 * label and the D9 prompt line, and re-reads once an Apply ends (its banner progress clears).
 */
export function useWorkspaceSetupState(
  workspaceKey: string,
  snapshot: WorkspaceKitSnapshot | null,
  reload?: () => void
): WorkspaceSetupState {
  const progress = useAppStore((s) => s.workspaceSetupProgressByWorkspace[workspaceKey] ?? null)
  const status = instructionsStatus(snapshot)
  useEffect(() => {
    if (status === 'missing' || status === 'ready' || status === 'invalid') {
      useAppStore.getState().setWorkspaceInstructionsPresence(workspaceKey, status !== 'missing')
    }
  }, [status, workspaceKey])
  const instructions = snapshot?.instructions
  const boardConnected = instructions?.status === 'ready' && instructions.config.workSource !== null
  useEffect(() => {
    if (instructions?.status === 'ready') {
      useAppStore.getState().setWorkspaceBoardConnected(workspaceKey, boardConnected)
    }
  }, [boardConnected, instructions?.status, workspaceKey])
  const applying = progress?.phase === 'applying'
  const wasApplying = useRef(applying)
  useEffect(() => {
    if (wasApplying.current && !applying) {
      reload?.()
    }
    wasApplying.current = applying
  }, [applying, reload])
  return resolveWorkspaceSetupState(status, progress)
}
