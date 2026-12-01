// Project Setup's on-screen draft refresh (Step 6C): the root's file watch and a catch-up read per launch.
import { useEffect, useMemo } from 'react'
import { joinPath } from '@/lib/path'
import { ORCA_WORKTREE_FILE_CHANGE_EVENT } from '@/runtime/files/watching/worktree-file-change-event'
import { useSourceControlWatchConsumer } from '@/components/editor/external-changes/watching/source-control-watch-consumers'
import { normalizeRuntimePathForComparison } from '../../../../../../shared/file-access/cross-platform-path'
import { WORKSPACE_SETUP_DRAFT_DIR } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { resolveWorkspaceSetupRoot, type WorkspaceSetupRoot } from '../engine/workspace-setup-root'
import {
  scheduleWorkspaceSetupDraftRead,
  watchWorkspaceSetupAgentTurns
} from './workspace-setup-draft-reader'

function touchesSetupDrafts(
  events: readonly { kind: string; absolutePath: string }[],
  rootPath: string
): boolean {
  const folder = normalizeRuntimePathForComparison(joinPath(rootPath, WORKSPACE_SETUP_DRAFT_DIR))
  const workspaceDir = normalizeRuntimePathForComparison(joinPath(rootPath, '.workspace'))
  return events.some((event) => {
    if (event.kind === 'overflow') {
      return true
    }
    const path = normalizeRuntimePathForComparison(event.absolutePath)
    return path === workspaceDir || path === folder || path.startsWith(`${folder}/`)
  })
}

function watchTarget(root: WorkspaceSetupRoot | null) {
  if (!root) {
    return null
  }
  return {
    worktreeId: root.rootWorktreeId,
    worktreePath: root.rootPath,
    connectionId: root.files.connectionId,
    runtimeEnvironmentId:
      root.files.target.kind === 'environment' ? root.files.target.environmentId : null
  }
}

/**
 * Keeps a workspace's draft reads current while Project Setup is mounted: the root's file watch (the app's shared
 * watcher, so it works on SSH and paired hosts) and a catch-up read on mount and on every new launch (restart,
 * return, Change AI). These reads only show drafts; attribution happens at the agent's turns.
 */
export function useWorkspaceSetupDraftWatch(
  workspaceKey: string,
  session: Pick<WorkspaceSetupSession, 'chat' | 'rootPath'>
): void {
  const launchId = session.chat?.launchId ?? null
  const rootPath = session.rootPath
  // Re-resolved when the session's root path changes (a relocated root is a new session).
  const root = useMemo(
    () => (launchId !== null && rootPath ? resolveWorkspaceSetupRoot(workspaceKey) : null),
    [launchId, rootPath, workspaceKey]
  )
  useSourceControlWatchConsumer(`workflow-setup:${workspaceKey}`, watchTarget(root))
  useEffect(() => {
    if (!root) {
      return
    }
    scheduleWorkspaceSetupDraftRead(workspaceKey)
    const runtimeEnvironmentId = watchTarget(root)?.runtimeEnvironmentId ?? null
    const onChange = (event: WindowEventMap[typeof ORCA_WORKTREE_FILE_CHANGE_EVENT]): void => {
      const { payload } = event.detail
      if (
        (event.detail.runtimeEnvironmentId ?? null) === runtimeEnvironmentId &&
        normalizeRuntimePathForComparison(payload.worktreePath) ===
          normalizeRuntimePathForComparison(root.rootPath) &&
        touchesSetupDrafts(payload.events, root.rootPath)
      ) {
        scheduleWorkspaceSetupDraftRead(workspaceKey)
      }
    }
    window.addEventListener(ORCA_WORKTREE_FILE_CHANGE_EVENT, onChange)
    // Turn ends are watched for the session's life (attribution), not only while this screen is open.
    watchWorkspaceSetupAgentTurns(workspaceKey)
    return () => {
      window.removeEventListener(ORCA_WORKTREE_FILE_CHANGE_EVENT, onChange)
    }
  }, [root, workspaceKey])
}
