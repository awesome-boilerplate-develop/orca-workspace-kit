import type React from 'react'
import { Search, User } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import type { WorkSourceProviderId } from '../../../../../shared/workspace-kit/workspace-instructions-config'
import { boardThirdGrouping } from '../../../../../shared/work-source/workspace-board-item'
import type {
  WorkspaceBoardGroupMode,
  WorkspaceBoardStateFilter
} from '../../../../../shared/work-source/workspace-board-view'
import type { BoardScopeState } from './use-workspace-board'
import { boardScopeDetail, boardScopeLabel } from './board-scope-label'

export type WorkspaceBoardFilterState = {
  scope: number | null
  state: WorkspaceBoardStateFilter
  mine: boolean
  query: string
  group: WorkspaceBoardGroupMode
}

export function useThirdGroupingLabel(provider: WorkSourceProviderId): string {
  const t = useTranslate()
  switch (boardThirdGrouping(provider)) {
    case 'repository':
      return t('workflow.board.group.repository', 'Repository')
    case 'area-path':
      return t('workflow.board.group.areaPath', 'Area path')
    case 'project':
      return t('workflow.board.group.project', 'Project')
    case 'team':
      return t('workflow.board.group.team', 'Team')
  }
}

export function WorkspaceBoardFilters({
  provider,
  scopes,
  counts,
  filters,
  searchRef,
  onChange
}: {
  provider: WorkSourceProviderId
  scopes: readonly BoardScopeState[]
  /** Items per scope index, and the total as `all`. */
  counts: { all: number; perScope: number[] }
  filters: WorkspaceBoardFilterState
  searchRef: React.RefObject<HTMLInputElement | null>
  onChange: (next: Partial<WorkspaceBoardFilterState>) => void
}): React.JSX.Element {
  const t = useTranslate()
  const third = boardThirdGrouping(provider)
  const thirdLabel = useThirdGroupingLabel(provider)
  const mineLabel = t('workflow.board.mine.label', 'Assigned to me')
  return (
    <div className="flex flex-wrap items-center gap-2">
      {scopes.length >= 2 ? (
        <>
          <ToggleGroup
            type="single"
            variant="chip"
            size="xs"
            spacing={1}
            className="flex-wrap"
            aria-label={t('workflow.board.scopes', 'Scopes')}
            value={filters.scope === null ? 'all' : String(filters.scope)}
            onValueChange={(next) =>
              next && onChange({ scope: next === 'all' ? null : Number(next) })
            }
          >
            <ToggleGroupItem value="all">
              {t('workflow.board.allScopes', 'All scopes')}{' '}
              <span className="text-2xs opacity-70">{counts.all}</span>
            </ToggleGroupItem>
            {scopes.map((entry, index) => (
              <ToggleGroupItem
                key={JSON.stringify(entry.scope)}
                value={String(index)}
                title={boardScopeDetail(entry.scope)}
              >
                {index + 1}. {boardScopeLabel(provider, entry.scope)}{' '}
                <span className="text-2xs opacity-70">{counts.perScope[index] ?? 0}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <span aria-hidden className="h-5 w-px bg-border" />
        </>
      ) : null}
      <ToggleGroup
        type="single"
        variant="segmented-pill"
        size="xs"
        aria-label={t('workflow.board.stateFilter', 'State')}
        value={filters.state}
        onValueChange={(next) => {
          if (next === 'open' || next === 'done' || next === 'all') {
            onChange({ state: next })
          }
        }}
      >
        <ToggleGroupItem value="open">{t('workflow.board.state.open', 'Open')}</ToggleGroupItem>
        <ToggleGroupItem value="done">{t('workflow.board.state.done', 'Done')}</ToggleGroupItem>
        <ToggleGroupItem value="all">{t('workflow.board.state.all', 'All')}</ToggleGroupItem>
      </ToggleGroup>
      <Tooltip>
        <TooltipTrigger asChild>
          <span>
            <ToggleGroup
              type="multiple"
              variant="chip"
              size="xs"
              aria-label={mineLabel}
              value={filters.mine ? ['mine'] : []}
              onValueChange={(next) => onChange({ mine: next.includes('mine') })}
            >
              <ToggleGroupItem value="mine" aria-label={mineLabel}>
                <User aria-hidden className="size-3.5" />
                {t('workflow.board.mineChip', 'Mine')}
              </ToggleGroupItem>
            </ToggleGroup>
          </span>
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={4}>
          {mineLabel}
        </TooltipContent>
      </Tooltip>
      <div className="relative w-52">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          ref={searchRef}
          density="compact"
          inset="leadingIcon"
          value={filters.query}
          aria-label={t('workflow.board.search', 'Search')}
          placeholder={t('workflow.board.searchPlaceholder', 'Search title, ID, repository')}
          onChange={(event) => onChange({ query: event.target.value })}
        />
      </div>
      <span className="flex-1" />
      <Label htmlFor="workspace-board-group" variant="control">
        {t('workflow.board.groupBy', 'Group')}
      </Label>
      <Select
        value={filters.group}
        onValueChange={(next) => {
          if (next === 'status' || next === 'feature' || next === third) {
            onChange({ group: next })
          }
        }}
      >
        <SelectTrigger id="workspace-board-group" size="sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="status">{t('workflow.board.group.status', 'Status')}</SelectItem>
          <SelectItem value="feature">{t('workflow.board.group.feature', 'Feature')}</SelectItem>
          <SelectItem value={third}>{thirdLabel}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )
}
