import React from 'react'
import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { SidebarSectionHeader } from '@/components/sidebar/SidebarSectionHeader'
import { openHeaderCreateComposer } from '@/components/sidebar/worktree-list/rows/header-create-workspace-target'
import { selectWorkspaceTabListScope } from '@/components/sidebar/worktree-list/listing/workspace-tab-list-scope'
import { useListedWorktreeCount } from '@/components/sidebar/worktree-list/listing/listed-worktree-count'
import { PROJECTS_SECTION_GROUP_KEY } from '../../../../../shared/sidebar-list/sections/group-keys'
import { getRepoExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import type { Repo } from '../../../../../shared/repository/repo-types'

/** The tab's root repo on the tab's host: the one project the list shows. */
function selectWorkspaceTabRootRepo(state: AppState): Repo | null {
  const scope = selectWorkspaceTabListScope(state)
  if (!scope) {
    return null
  }
  return (
    state.repos.find(
      (repo) =>
        repo.id === scope.tabRepoId &&
        (scope.hostId === undefined || getRepoExecutionHostId(repo) === scope.hostId)
    ) ?? null
  )
}

/** The workspace tab's worktree list header (spec S7): "Worktrees · N", fold and New worktree; no project options. */
export const WorkspaceWorktreesHeader = React.memo(
  function WorkspaceWorktreesHeader(): React.JSX.Element {
    const t = useTranslate()
    useTranslation()
    const rootRepo = useAppStore(selectWorkspaceTabRootRepo)
    const count = useListedWorktreeCount()
    // The Projects section key, so Reveal current unfolds the list (reveal-ancestors.ts).
    const collapsed = useAppStore((s) => s.collapsedGroups.has(PROJECTS_SECTION_GROUP_KEY))
    const toggleCollapsedGroup = useAppStore((s) => s.toggleCollapsedGroup)
    const title = t('workflow.worktrees.title', 'Worktrees')
    const newLabel = t('workflow.worktrees.newWorktree', 'New worktree')

    return (
      <SidebarSectionHeader
        title={title}
        sectionId="worktrees"
        fold={{
          collapsed,
          label: collapsed
            ? t('sidebar.projectsSection.expand', 'Expand {{title}}', { title })
            : t('sidebar.projectsSection.collapse', 'Collapse {{title}}', { title }),
          onToggle: () => toggleCollapsedGroup(PROJECTS_SECTION_GROUP_KEY)
        }}
        summary={
          count === null ? null : (
            <span
              className="pointer-events-none text-xs tabular-nums text-muted-foreground/60"
              data-workspace-worktrees-count=""
            >
              · {count}
            </span>
          )
        }
        actions={
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="text-muted-foreground"
                aria-label={newLabel}
                disabled={!rootRepo}
                data-workspace-worktrees-create=""
                onClick={() => rootRepo && openHeaderCreateComposer(rootRepo, { pinHost: true })}
              >
                <Plus className="size-3.5" strokeWidth={2.25} />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              {newLabel}
            </TooltipContent>
          </Tooltip>
        }
      />
    )
  }
)
