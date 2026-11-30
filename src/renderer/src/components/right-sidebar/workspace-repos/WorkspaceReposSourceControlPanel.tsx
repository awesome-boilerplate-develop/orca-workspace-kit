import { useMemo, useState } from 'react'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import { SourceControlCardsPanel } from '../folder-workspaces/FolderWorkspaceSourceControlPanel'
import { orderWorkspaceRepoCards } from './workspace-repo-card-order'
import { useWorkspaceRepoCards } from './use-workspace-repo-cards'

/**
 * Source Control of a multi-repo workspace: one card per repo, root → changed → clean (spec 1.11). Each workspace
 * (per host) gets its own cards, and Refresh all starts them over: order and open/closed decided afresh.
 */
export default function WorkspaceReposSourceControlPanel(): React.JSX.Element {
  const { workspace, cards } = useWorkspaceRepoCards()
  const [refreshGeneration, setRefreshGeneration] = useState(0)
  return (
    <WorkspaceRepoCardsPanel
      key={`${workspace?.root.executionHostId}\t${workspace?.root.key}\t${refreshGeneration}`}
      workspace={workspace}
      cards={cards}
      onRefreshAll={() => setRefreshGeneration((generation) => generation + 1)}
    />
  )
}

function WorkspaceRepoCardsPanel({
  workspace,
  cards,
  onRefreshAll
}: ReturnType<typeof useWorkspaceRepoCards> & { onRefreshAll: () => void }): React.JSX.Element {
  const t = useTranslate()
  // `id<TAB>1|0` per card whose status is known; status ticks that keep a repo changed leave it alone.
  const statusKey = useAppStore((state) =>
    cards
      .flatMap((card) => {
        const entries = state.gitStatusByWorktree[card.worktreeId]
        return entries === undefined ? [] : [`${card.worktreeId}\t${entries.length > 0 ? 1 : 0}`]
      })
      .join('\n')
  )
  // Each repo's group is decided at its first status, as its card's open/closed state is, so cards never move
  // under the user (a commit box keeps focus) and changed/open, clean/closed always line up. Reopening the panel
  // or Refresh all sorts again.
  const [changedAtFirstStatus, setChangedAtFirstStatus] = useState<ReadonlyMap<string, boolean>>(
    () => new Map()
  )
  const firstStatuses = statusKey
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split('\t'))
    .filter(([id]) => id !== undefined && !changedAtFirstStatus.has(id))
  if (firstStatuses.length > 0) {
    setChangedAtFirstStatus(
      new Map([
        ...changedAtFirstStatus,
        ...firstStatuses.map(([id, changed]): [string, boolean] => [id ?? '', changed === '1'])
      ])
    )
  }
  // Unknown status sorts with the changed repos, as an unknown card starts open.
  const ordered = useMemo(
    () =>
      orderWorkspaceRepoCards(cards, (card) => changedAtFirstStatus.get(card.worktreeId) ?? true),
    [cards, changedAtFirstStatus]
  )
  return (
    <SourceControlCardsPanel
      title={workspace?.root.name}
      subtitle={t('workflow.workspaceRepos.repoCount', '{{count}} repositories', {
        count: ordered.length,
        defaultValue_one: '{{count}} repository'
      })}
      owners={ordered}
      titleCardsByRepo
      onRefreshAll={onRefreshAll}
      empty={
        <div className="p-6 text-center text-sm text-muted-foreground">
          {t('workflow.workspaceRepos.noRepos', 'No cloned repositories in this workspace yet.')}
        </div>
      }
    />
  )
}
