import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import { selectWorktreeIdsWithLiveAgent } from '@/components/sidebar/workspace-actions/sleep/use-worktree-sleep-state'
import { projectRemovalTargets } from '@/components/sidebar/workspace-actions/deletion/removal-unsaved-files'
import { getWorktreeIdsWithStructuredChat } from '@/components/sidebar/worktree-list/listing/visible-worktree-activity-inputs'
import {
  getStructuredAgentSessionTabsInWorkspace,
  structuredTabPaneKey
} from '@/components/native-chat/session/status/structured-agent-session-tabs'
import { lastViewUnsavedFiles } from '@/components/editor/save/flush/removal-unsaved-editor-files'
import { getKnownRepoWorktreeIds } from '@/store/repos/repo-removal'
import { worktreePurgeClosedFileIds } from '@/store/slices/worktrees/teardown/worktree-purge-closed-files'
import type { WorktreePurgeTarget } from '@/store/slices/worktrees/teardown/worktree-purge-target'
import { selectExecutionHostDisplayLabel } from '@/runtime/hosts/display/execution-host-display-label'
import { workspaceMemberRepos } from '../menu/active-workflow-workspace'
import {
  getRepoExecutionHostId,
  parseExecutionHostId,
  type ExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { parseRemoteRuntimePtyId } from '../../../../../shared/remote-runtime/remote-runtime-pty-id'
import { getRepoIdFromWorktreeId, getRepoMainWorktreeId } from '../../../../../shared/worktree/id'
import { workspaceTabName } from './workspace-tab-membership'

/** Whether a PTY runs on `hostId`: a paired server's PTYs name it; this computer and SSH hosts own the rest. */
function ptyRunsOnHost(ptyId: string, hostId: ExecutionHostId): boolean {
  const server = parseRemoteRuntimePtyId(ptyId)?.environmentId ?? null
  const host = parseExecutionHostId(hostId)
  return host?.kind === 'runtime' ? server === host.environmentId : server === null
}

function livePtyTabs(
  state: AppState,
  worktreeId: string,
  executionHostId: ExecutionHostId | null | undefined
): number {
  return (state.tabsByWorktree[worktreeId] ?? []).filter((tab) =>
    (state.ptyIdsByTabId[tab.id] ?? []).some(
      (ptyId) => !executionHostId || ptyRunsOnHost(ptyId, executionHostId)
    )
  ).length
}

/**
 * Worktrees of the workspace with something running: a live PTY (on `executionHostId` when given), a live agent
 * status, or an awake native chat. Locate refuses while any remain.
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
  return [...candidates].filter(
    (worktreeId) =>
      memberIds.has(getRepoIdFromWorktreeId(worktreeId)) &&
      (livePtyTabs(state, worktreeId, executionHostId) > 0 ||
        liveAgentWorktreeIds.has(worktreeId) ||
        awakeChatWorktreeIds.has(worktreeId))
  )
}

/** Sessions Remove stops on the host: terminal tabs with a live PTY there (a terminal agent is one) plus awake chats. */
function countRunningSessions(
  state: AppState,
  worktreeIds: readonly string[],
  hostId: ExecutionHostId
): number {
  let count = 0
  for (const worktreeId of worktreeIds) {
    const awakeChats = getStructuredAgentSessionTabsInWorkspace(
      state.unifiedTabsByWorktree,
      worktreeId
    ).filter(
      (tab) => state.structuredChatSleptAtByPaneKey[structuredTabPaneKey(tab)] === null
    ).length
    // A live agent status with neither (a host-side agent) still is one session.
    count += Math.max(1, livePtyTabs(state, worktreeId, hostId) + awakeChats)
  }
  return count
}

/** One host-qualified project row the user confirmed for removal. */
export type WorkspaceRemovalMember = Pick<Repo, 'id' | 'displayName' | 'path'>

/** What removing a workspace tab takes out of Orca, frozen when its warning opens. */
export type WorkspaceRemovalPlan = {
  repoId: string
  name: string
  hostId: ExecutionHostId
  /** Every confirmed row on `hostId`: registered children under the folder (D14), then the root. */
  members: WorkspaceRemovalMember[]
  childRepos: WorkspaceRemovalMember[]
  runningSessionCount: number
  /** Linked worktrees Orca lists for these repos; their folders stay on disk. */
  linkedWorktreeCount: number
  /** A paired server's name: its workspace is never deregistered from here (Phase 1), only its tab closes. */
  pairedServer: string | null
  unsavedTargets: WorktreePurgeTarget[]
  /** Unsaved files shown in the warning, read without flushing any editor. */
  unsavedFileIds: string[]
}

export function selectWorkspaceRemovalPlan(
  state: AppState,
  tabRepoId: string,
  executionHostId?: ExecutionHostId | null
): WorkspaceRemovalPlan | null {
  const repos = workspaceMemberRepos(state, tabRepoId, executionHostId)
  const root = repos.find((repo) => repo.id === tabRepoId)
  if (!root) {
    return null
  }
  const hostId = getRepoExecutionHostId(root)
  const toMember = (repo: Repo): WorkspaceRemovalMember => ({
    id: repo.id,
    displayName: repo.displayName,
    path: repo.path
  })
  const childRepos = repos.filter((repo) => repo.id !== tabRepoId).map(toMember)
  const running = selectWorkspaceRunningWorktreeIds(state, tabRepoId, hostId)
  const unsavedTargets = projectRemovalTargets(
    state,
    repos.map((repo) => ({ repoId: repo.id, hostId }))
  )
  return {
    repoId: tabRepoId,
    name: workspaceTabName(root),
    hostId,
    members: [...childRepos, toMember(root)],
    childRepos,
    runningSessionCount: countRunningSessions(state, running, hostId),
    // Listed and detected rows alike, minus each repo's own checkout.
    linkedWorktreeCount: repos.flatMap((repo) =>
      getKnownRepoWorktreeIds(state, repo.id, hostId).filter(
        (id) => id !== getRepoMainWorktreeId(repo)
      )
    ).length,
    pairedServer:
      parseExecutionHostId(hostId)?.kind === 'runtime'
        ? selectExecutionHostDisplayLabel(state, hostId)
        : null,
    unsavedTargets,
    unsavedFileIds: lastViewUnsavedFiles(
      state,
      worktreePurgeClosedFileIds(state, unsavedTargets)
    ).map((file) => file.id)
  }
}

/** The plan for the current store, read once when the warning opens. */
export function readWorkspaceRemovalPlan(
  tabRepoId: string,
  executionHostId?: ExecutionHostId | null
): WorkspaceRemovalPlan | null {
  return selectWorkspaceRemovalPlan(useAppStore.getState(), tabRepoId, executionHostId)
}

/** The confirmed rows: host plus each id and path. */
export function scopeKey(plan: WorkspaceRemovalPlan): string {
  return [
    plan.hostId,
    ...plan.members.map((member) => `${member.id}\u0000${member.path}`).sort()
  ].join('\u0001')
}
