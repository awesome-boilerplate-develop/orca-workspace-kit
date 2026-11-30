import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import { selectWorktreeIdsWithLiveAgent } from '@/components/sidebar/workspace-actions/sleep/use-worktree-sleep-state'
import { sleepWorktreesReportingFailures } from '@/components/sidebar/workspace-actions/sleep/sleep-worktree-flow'
import { selectActiveWorkspaceTabRepoId } from './workspace-tab-membership'
import { workspaceMemberRepos } from '../menu/active-workflow-workspace'
import { getWorktreeIdsWithStructuredChat } from '@/components/sidebar/worktree-list/listing/visible-worktree-activity-inputs'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { getRepoIdFromWorktreeId } from '../../../../../shared/worktree/id'
import { activateWorkspaceTab, neighbourWorkspaceTab } from './workspace-tab-activation'

/**
 * Worktrees of the workspace with something running: a live PTY (terminal or terminal agent), a live agent status,
 * or an awake native chat. Close confirms (T4) and stops exactly these. No count: a PTY-backed agent also reports a
 * status, so a number would double-count.
 */
export function selectWorkspaceRunningWorktreeIds(
  state: AppState,
  tabRepoId: string,
  executionHostId?: ExecutionHostId | null
): string[] {
  const memberIds = new Set(
    workspaceMemberRepos(state, tabRepoId, executionHostId).map((repo) => repo.id)
  )
  const liveAgentWorktreeIds = selectWorktreeIdsWithLiveAgent(state)
  const awakeChatWorktreeIds = getWorktreeIdsWithStructuredChat(
    state.unifiedTabsByWorktree,
    state.structuredChatSleptAtByPaneKey
  )
  // From the session inventory itself, not the listed worktrees: a moved folder's worktree is no longer listed
  // while its shells and agents still run.
  const candidates = new Set([
    ...Object.keys(state.tabsByWorktree),
    ...liveAgentWorktreeIds,
    ...awakeChatWorktreeIds
  ])
  return [...candidates].filter((worktreeId) => {
    if (!memberIds.has(getRepoIdFromWorktreeId(worktreeId))) {
      return false
    }
    const hasPty = (state.tabsByWorktree[worktreeId] ?? []).some(
      (tab) => (state.ptyIdsByTabId[tab.id] ?? []).length > 0
    )
    return hasPty || liveAgentWorktreeIds.has(worktreeId) || awakeChatWorktreeIds.has(worktreeId)
  })
}

/** Closes the tab only (T4): the repo stays in Orca, nothing on disk changes, and its menu choice is kept. */
export function closeWorkspaceTabNow(repoId: string): void {
  const state = useAppStore.getState()
  const wasActive = selectActiveWorkspaceTabRepoId(state) === repoId
  const neighbour = wasActive ? neighbourWorkspaceTab(repoId) : null
  state.removeWorkflowWorkspaceTab(repoId)
  if (!wasActive) {
    return
  }
  if (neighbour) {
    void activateWorkspaceTab(neighbour)
  } else {
    useAppStore.getState().setActiveWorktree(null)
  }
}

/**
 * Puts the workspace to sleep (Orca's supported teardown: terminals and chats stop, their tabs stay to resume, panes
 * hide), then closes the tab; false keeps it open. The repo is never deregistered.
 */
export async function stopSessionsAndCloseWorkspaceTab(
  repoId: string,
  executionHostId?: ExecutionHostId | null
): Promise<boolean> {
  const worktreeIds = selectWorkspaceRunningWorktreeIds(
    useAppStore.getState(),
    repoId,
    executionHostId
  )
  const outcome = await sleepWorktreesReportingFailures(worktreeIds, { markChatsAsleep: true })
  if (outcome.failedWorktreeIds.length > 0) {
    toast.error(
      translate(
        'workflow.workspaceTabs.closeStopFailed',
        'Some sessions did not stop, so the workspace stayed open'
      ),
      { description: outcome.errors.join('\n') || undefined }
    )
    return false
  }
  closeWorkspaceTabNow(repoId)
  return true
}
