import type React from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type {
  WorkspaceBoardItem,
  WorkspaceBoardThirdGrouping
} from '../../../../../shared/work-source/workspace-board-item'
import type { WorkspaceBoardGroup } from '../../../../../shared/work-source/workspace-board-view'
import { StatusDot, WorkspaceBoardRow } from './WorkspaceBoardRow'

export function boardColumnValue(
  item: WorkspaceBoardItem,
  third: WorkspaceBoardThirdGrouping
): string | null {
  // The owner is the same on every row; the repository name is what tells them apart.
  return third === 'repository' ? (item.repository?.split('/').at(-1) ?? null) : item.group
}

export function WorkspaceBoardGroups({
  groups,
  all,
  third,
  isCollapsed,
  selectedKey,
  now,
  onToggle,
  onSelect
}: {
  groups: readonly WorkspaceBoardGroup[]
  all: readonly WorkspaceBoardItem[]
  third: WorkspaceBoardThirdGrouping
  isCollapsed: (group: WorkspaceBoardGroup) => boolean
  selectedKey: string | null
  now: number
  onToggle: (group: WorkspaceBoardGroup) => void
  onSelect: (key: string) => void
}): React.JSX.Element {
  return (
    <>
      {groups.map((group) => {
        const collapsed = isCollapsed(group)
        const Chevron = collapsed ? ChevronRight : ChevronDown
        return (
          <div key={group.key} role="rowgroup">
            <button
              type="button"
              aria-expanded={!collapsed}
              onClick={() => onToggle(group)}
              className="sticky top-0 z-[1] flex w-full items-center gap-2 bg-muted px-5 py-2 text-left text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Chevron aria-hidden className="size-3.5 shrink-0" />
              {group.tone === 'todo' || group.tone === 'in-progress' || group.tone === 'done' ? (
                <StatusDot category={group.tone} />
              ) : null}
              <span className="min-w-0 truncate">{group.label}</span>
              <span className="font-normal text-muted-foreground">{group.count}</span>
            </button>
            {collapsed
              ? null
              : group.rows.map((row) => (
                  <WorkspaceBoardRow
                    key={row.item.key}
                    item={row.item}
                    depth={row.depth}
                    all={all}
                    selected={row.item.key === selectedKey}
                    now={now}
                    columnValue={boardColumnValue(row.item, third)}
                    onSelect={() => onSelect(row.item.key)}
                  />
                ))}
          </div>
        )
      })}
    </>
  )
}
