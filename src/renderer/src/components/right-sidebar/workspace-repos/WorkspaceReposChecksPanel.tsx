import { useMemo } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { Worktree } from '../../../../../shared/worktree/types'
import { WorktreesPrChecksPanel } from '../hosted-review/folder-checks/FolderWorkspacePrChecksPanel'
import { useWorkspaceRepoCards } from './use-workspace-repo-cards'
import {
  arrangeWorkspaceRepoChecks,
  countWorkspaceReposWithoutCard
} from './workspace-repo-card-order'
import { WorkspaceRepoChecksSummary } from './WorkspaceRepoChecksSummary'

/** Checks of a multi-repo workspace: a card per repo with a pull request, failing first (spec 1.11). */
export default function WorkspaceReposChecksPanel({
  isVisible
}: {
  isVisible: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const { workspace, cards } = useWorkspaceRepoCards()
  const worktrees = useMemo(() => cards.map((card) => card.worktree), [cards])
  // Each card's repo is already on the workspace's host; a same-id twin elsewhere never answers.
  const repoForWorktree = useMemo(() => {
    const repoByWorktree = new Map(cards.map((card) => [card.worktree, card.repo]))
    return (worktree: Worktree) => repoByWorktree.get(worktree) ?? null
  }, [cards])
  return (
    <WorktreesPrChecksPanel
      isVisible={isVisible}
      // Same-id workspaces on two hosts are separate scopes.
      scopeKey={workspace ? `${workspace.root.executionHostId}\t${workspace.root.key}` : ''}
      tellsMissesApart
      worktrees={worktrees}
      arrangeRows={arrangeWorkspaceRepoChecks}
      footer={(rows, { refreshing, retry }) => (
        <WorkspaceRepoChecksSummary
          {...countWorkspaceReposWithoutCard(rows)}
          refreshing={refreshing}
          onRetry={retry}
        />
      )}
      repoForWorktree={repoForWorktree}
      empty={
        <div className="p-6 text-center text-sm text-muted-foreground">
          {t('workflow.workspaceRepos.noRepos', 'No cloned repositories in this workspace yet.')}
        </div>
      }
    />
  )
}
