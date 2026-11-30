import { useTabAgentMenuLaunch } from '../../agent/launch-menu/use-tab-agent-menu-launch'
import type { WorkspaceRepos } from './workspace-child-repos'
import { workspaceAgentDestination, workspaceRootAvailable } from './workspace-root-launch'

/** An agent launch from a tab group: into the workspace's launch checkout (D2), shown only once it opened there. */
export function useWorkspaceRootAgentLaunch({
  workspaceRepos,
  worktreeId,
  groupId,
  ...launch
}: Parameters<typeof useTabAgentMenuLaunch>[0] & {
  workspaceRepos: WorkspaceRepos | null
}): ReturnType<typeof useTabAgentMenuLaunch> {
  const elsewhere =
    workspaceRepos && workspaceRepos.launchWorktreeId !== worktreeId ? workspaceRepos : null
  const launchAgent = useTabAgentMenuLaunch({
    ...launch,
    worktreeId: elsewhere?.launchWorktreeId ?? worktreeId,
    groupId: elsewhere ? undefined : groupId,
    ...(elsewhere ? { destination: workspaceAgentDestination(elsewhere, worktreeId) } : {})
  })
  return (row, draft, pickerEntry) =>
    elsewhere && !workspaceRootAvailable(elsewhere) ? false : launchAgent(row, draft, pickerEntry)
}
