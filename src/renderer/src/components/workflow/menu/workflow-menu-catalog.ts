/** Highest workflow phase shipped in this build; items of later phases stay hidden (spec S5). */
export const WORKFLOW_SHIPPED_PHASE = 1

export type WorkflowMenuItemId =
  | 'overview'
  | 'board'
  | 'story-plan'
  | 'local-board'
  | 'sessions'
  | 'handoff'
  | 'project-docs'
  | 'project-setup'

export type WorkflowMenuGroupId = 'intake' | 'execution'

type WorkflowMenuItem = {
  id: WorkflowMenuItemId
  phase: number
  group: WorkflowMenuGroupId | null
  /** Shown only when the workspace has connected a board. */
  needsBoard?: boolean
}

/** What the workspace has, for items that exist only with it. */
export type WorkflowMenuAvailability = { boardConnected: boolean }

const NO_BOARD: WorkflowMenuAvailability = { boardConnected: false }

export type WorkflowMenuSection = {
  group: WorkflowMenuGroupId | null
  items: readonly WorkflowMenuItem[]
}

export const DEFAULT_WORKFLOW_MENU_ITEM_ID: WorkflowMenuItemId = 'overview'

// Menu order and phases from the sidebar spec, section 3.
const WORKFLOW_MENU_ITEMS: readonly WorkflowMenuItem[] = [
  { id: 'overview', phase: 1, group: null },
  { id: 'board', phase: 1, group: 'intake', needsBoard: true },
  { id: 'story-plan', phase: 2, group: 'execution' },
  { id: 'local-board', phase: 3, group: 'execution' },
  { id: 'sessions', phase: 2, group: 'execution' },
  { id: 'handoff', phase: 4, group: 'execution' },
  { id: 'project-docs', phase: 1, group: null },
  { id: 'project-setup', phase: 1, group: null }
]

function shippedItems(
  phase: number,
  availability: WorkflowMenuAvailability
): readonly WorkflowMenuItem[] {
  return WORKFLOW_MENU_ITEMS.filter(
    (item) => item.phase <= phase && (!item.needsBoard || availability.boardConnected)
  )
}

/** Shipped items in menu order, split into runs that share a group, so a header shows only above visible items. */
export function shippedWorkflowMenuSections(
  phase: number = WORKFLOW_SHIPPED_PHASE,
  availability: WorkflowMenuAvailability = NO_BOARD
): WorkflowMenuSection[] {
  const sections: { group: WorkflowMenuGroupId | null; items: WorkflowMenuItem[] }[] = []
  for (const item of shippedItems(phase, availability)) {
    const last = sections.at(-1)
    if (last && last.group === item.group) {
      last.items.push(item)
    } else {
      sections.push({ group: item.group, items: [item] })
    }
  }
  return sections
}

/** The stored choice when it is a shipped item; anything else (missing, unknown, not yet shipped) is Overview. */
export function resolveWorkflowMenuItemId(
  stored: string | undefined,
  phase: number = WORKFLOW_SHIPPED_PHASE,
  availability: WorkflowMenuAvailability = NO_BOARD
): WorkflowMenuItemId {
  return (
    shippedItems(phase, availability).find((item) => item.id === stored)?.id ??
    DEFAULT_WORKFLOW_MENU_ITEM_ID
  )
}
