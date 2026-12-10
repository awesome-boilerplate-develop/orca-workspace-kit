// Repositories step Undo (3.3): the rows before each change, the member's or the agent's plan merge, newest last.
import { useAppStore } from '@/store'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupRepoSnapshot } from '@/store/slices/ui/ui-slice-workspace-setup-contract'

const MAX_SNAPSHOTS = 20

export function repoSnapshot(draft: WorkspaceSetupDraft): WorkspaceSetupRepoSnapshot {
  return { repos: draft.repos, pendingCloneUrls: draft.pendingCloneUrls }
}

export function pushRepoUndo(workspaceKey: string, snapshot: WorkspaceSetupRepoSnapshot): void {
  useAppStore.getState().setWorkspaceSetupChatLive(workspaceKey, (live) => ({
    ...live,
    repoUndo: [...(live.repoUndo ?? []), snapshot].slice(-MAX_SNAPSHOTS)
  }))
}

/** Puts the rows back as they were before the last change; false when there is nothing to undo. */
export function undoRepoChange(workspaceKey: string): boolean {
  const store = useAppStore.getState()
  const stack = store.workspaceSetupChatLiveByWorkspace[workspaceKey]?.repoUndo ?? []
  const last = stack.at(-1)
  if (!last) {
    return false
  }
  store.updateWorkspaceSetupDraft(workspaceKey, (draft) => ({ ...draft, ...last }))
  store.setWorkspaceSetupChatLive(workspaceKey, (live) => ({
    ...live,
    repoUndo: stack.slice(0, -1),
    repoHighlights: null
  }))
  return true
}

/** Folder paths of the rows a change added or altered (roles, inclusion, clone, description). */
export function changedRepoPaths(
  before: WorkspaceSetupRepoSnapshot['repos'],
  after: WorkspaceSetupRepoSnapshot['repos']
): string[] {
  const was = new Map(before.map((repo) => [repo.path, repo]))
  return after
    .filter((repo) => {
      const prior = was.get(repo.path)
      return (
        !prior ||
        prior.included !== repo.included ||
        (prior.what ?? '') !== (repo.what ?? '') ||
        (prior.stack ?? '') !== (repo.stack ?? '') ||
        prior.roles.join('\n') !== repo.roles.join('\n') ||
        JSON.stringify(prior.clone) !== JSON.stringify(repo.clone)
      )
    })
    .map((repo) => repo.path)
}
