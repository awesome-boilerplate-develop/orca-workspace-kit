import { useEffect } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useAppStore } from '@/store'
import { readInstructions } from '../workspace-kit/workspace-kit-snapshot'
import { workspaceRootFileContext } from '../workspace-kit/workspace-root-scope'
import { selectWorkflowWorkspaceRoot } from './active-workflow-workspace'

/** Focus re-reads are skipped this soon after one: each costs a request on a remote host. */
const MIN_READ_INTERVAL_MS = 10_000

/**
 * Whether the active workspace has a board, for the menu before its workflow tab ever opens. Reads only
 * `.workspace/instructions.md`; an unreadable file keeps the last known answer.
 */
export function useWorkspaceBoardConnection(workspaceKey: string | null): boolean {
  const root = useAppStore(
    useShallow((s) => (workspaceKey ? selectWorkflowWorkspaceRoot(s, workspaceKey) : null))
  )
  const connected = useAppStore((s) =>
    workspaceKey ? (s.workspaceBoardConnectedByWorkspace[workspaceKey] ?? false) : false
  )
  const rootWorktreeId = root?.rootWorktreeId ?? null
  const rootPath = root?.rootPath ?? null
  const executionHostId = root?.executionHostId ?? null
  useEffect(() => {
    if (!workspaceKey || !rootWorktreeId || !rootPath || !executionHostId) {
      return
    }
    let current = true
    let lastReadAt = 0
    const read = (): void => {
      const context = workspaceRootFileContext({ rootWorktreeId, rootPath, executionHostId })
      if (!context || Date.now() - lastReadAt < MIN_READ_INTERVAL_MS) {
        return
      }
      lastReadAt = Date.now()
      void readInstructions(context, rootPath)
        .then((result) => {
          if (current && result.status === 'ready') {
            useAppStore
              .getState()
              .setWorkspaceBoardConnected(workspaceKey, result.config.workSource !== null)
          }
        })
        .catch(() => {})
    }
    read()
    window.addEventListener('focus', read)
    return () => {
      current = false
      window.removeEventListener('focus', read)
    }
  }, [executionHostId, rootPath, rootWorktreeId, workspaceKey])
  return connected
}
