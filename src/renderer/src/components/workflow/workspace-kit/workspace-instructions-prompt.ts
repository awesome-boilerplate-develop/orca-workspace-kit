import { useAppStore } from '@/store'
import { joinPath } from '@/lib/path'
import { parseWslUncPath } from '../../../../../shared/file-access/wsl-paths'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../../../../../shared/workspace-kit/workspace-managed-blocks'
import { prefixWorkspaceInstructionsLine } from '../../../../../shared/workflow/workspace-instructions-prompt-line'
import {
  selectWorkflowWorkspaceRoot,
  workflowWorkspaceKeyForWorktree,
  workspaceTabOwnerForRepo
} from '../menu/active-workflow-workspace'

/**
 * The path a session should read, or null when the workspace has no instructions (or Orca does not know yet). At
 * the root it is relative; elsewhere (child repo, linked worktree) absolute, in the agent's own form for a WSL root.
 */
function instructionsPathFor(
  workspaceKey: string,
  worktreeId: string | null,
  executionHostId?: ExecutionHostId
): string | null {
  const state = useAppStore.getState()
  if (state.workspaceInstructionsPresenceByWorkspace[workspaceKey] !== true) {
    return null
  }
  const root = selectWorkflowWorkspaceRoot(state, workspaceKey, executionHostId)
  if (!root) {
    return null
  }
  if (worktreeId === root.rootWorktreeId) {
    return WORKSPACE_INSTRUCTIONS_PATH
  }
  const wsl = parseWslUncPath(root.rootPath)
  return wsl
    ? `${wsl.linuxPath.replace(/\/$/, '')}/${WORKSPACE_INSTRUCTIONS_PATH}`
    : joinPath(root.rootPath, WORKSPACE_INSTRUCTIONS_PATH)
}

/** D9 at the new-agent-tab boundary, once the session's destination checkout (and its host) is known. */
export function withWorkspaceInstructionsLine(
  prompt: string,
  worktreeId: string,
  executionHostId?: ExecutionHostId
): string {
  const key = workflowWorkspaceKeyForWorktree(useAppStore.getState(), worktreeId, executionHostId)
  return prefixWorkspaceInstructionsLine(
    prompt,
    instructionsPathFor(key, worktreeId, executionHostId)
  )
}

/** D9 for a session in a worktree the composer is about to create for `repoId` (never the root checkout). */
export function withWorkspaceInstructionsLineForNewWorktree(
  prompt: string,
  repoId: string,
  executionHostId?: ExecutionHostId | null
): string {
  const host = executionHostId ?? undefined
  const key = workspaceTabOwnerForRepo(useAppStore.getState(), repoId, host) ?? repoId
  return prefixWorkspaceInstructionsLine(prompt, instructionsPathFor(key, null, host))
}
