// The setup agent's validated rule plan → the Rules decision table (spec 3.5, 3.12). Pure; a merge never moves or
// drops a decision the member made.
import type { RulePlan, RulePlanDecision } from '../workspace-kit/rule-plan-schema'
import { foldWorkspacePath } from '../workspace-kit/workspace-repo-folder'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupRuleAction,
  WorkspaceSetupRuleDecision
} from './workspace-setup-draft'

const RULE_ACTION_BY_DECISION: Record<RulePlanDecision, WorkspaceSetupRuleAction> = {
  'keep-in-agents-md': 'keep',
  always: 'always',
  'rule-file': 'move-to-rules',
  'doc-link': 'doc-link',
  'merge-into-skill': 'merge-skill'
}

/** Only a rule already in a multi-repo AGENTS.md can stay there: setup writes no core rule into the member's file. */
function ruleAction(
  item: RulePlan['items'][number],
  kind: WorkspaceSetupDraft['kind']
): WorkspaceSetupRuleAction {
  const action = RULE_ACTION_BY_DECISION[item.decision]
  return action === 'keep' && (kind === 'single-repo' || item.origin !== 'agents-md')
    ? 'always'
    : action
}

function decisionFromItem(
  item: RulePlan['items'][number],
  kind: WorkspaceSetupDraft['kind']
): WorkspaceSetupRuleDecision {
  const toFile = item.decision === 'rule-file'
  return {
    id: item.id,
    title: item.text,
    action: ruleAction(item, kind),
    ruleFile: toFile ? (item.ruleFile ?? null) : null,
    ...(toFile && item.when !== undefined ? { when: item.when } : {}),
    ...(item.sourceLine !== undefined ? { sourceLine: item.sourceLine } : {}),
    origin: item.origin
  }
}

const textKey = (text: string): string => text.trim().replace(/\s+/g, ' ').toLowerCase()

/** Pairs plan items with current rows: by id, then by identical text only where exactly one row and one item share it. */
function matchRuleRows(
  current: readonly WorkspaceSetupRuleDecision[],
  items: RulePlan['items']
): Map<number, number> {
  const rowById = new Map(current.map((row, index) => [row.id, index]))
  const match = new Map<number, number>()
  items.forEach((item, index) => {
    const row = rowById.get(item.id)
    if (row !== undefined) {
      match.set(index, row)
    }
  })
  const usedRows = new Set(match.values())
  const freeItems = items.map((_, index) => index).filter((index) => !match.has(index))
  for (const index of freeItems) {
    const key = textKey(items[index].text)
    const rows = current.flatMap((row, position) =>
      !usedRows.has(position) && textKey(row.title) === key ? [position] : []
    )
    const twins = freeItems.filter((other) => textKey(items[other].text) === key)
    if (rows.length === 1 && twins.length === 1) {
      match.set(index, rows[0])
      usedRows.add(rows[0])
    }
  }
  return match
}

export type RulePlanMergeOptions = {
  /** The plan answers the member's own Suggest rules: its suggestions start ticked. */
  includeSuggestions?: boolean
}

const DESTINATION_FIELDS = ['action', 'ruleFile', 'when'] as const

const edited = (row: WorkspaceSetupRuleDecision | undefined, field: string): boolean =>
  (row?.memberEdits ?? []).some((entry) => entry === field)

/**
 * Whether a row Apply writes: the member's tick wins; else the member's own rules and AGENTS.md's start ticked, and
 * an agent's suggestion only when it is new in the plan answering the member's Suggest rules.
 */
function includedFor(
  item: RulePlan['items'][number],
  mine: WorkspaceSetupRuleDecision | undefined,
  options: RulePlanMergeOptions
): boolean {
  if (mine && edited(mine, 'included')) {
    return mine.included !== false
  }
  if (item.origin !== 'suggested') {
    return true
  }
  // Only a suggestion new in the plan that answers Suggest rules starts ticked; one already shown keeps its tick.
  return mine ? mine.included !== false : options.includeSuggestions === true
}

const sameDestination = (a: WorkspaceSetupRuleDecision, b: WorkspaceSetupRuleDecision): boolean =>
  a.title === b.title && a.action === b.action && a.ruleFile === b.ruleFile && a.when === b.when

/**
 * The Rules table follows each rule plan the agent writes (3.5), in plan order. An item finds its row by id, or by
 * identical text when that pairing is unambiguous; line numbers are not trusted (they shift between rewrites). What
 * the member set on a row wins: its place (action, file, `when`), its tick and its removal. A member row nothing
 * matches unambiguously stays as its own row at the end and the plan's item is added beside it. `changedIds`: rows
 * new or moved by this plan, for the table to point out. `rules.skipped` is the member's and is left as it is.
 */
export function mergeRulePlan(
  draft: WorkspaceSetupDraft,
  plan: RulePlan,
  options: RulePlanMergeOptions = {}
): { draft: WorkspaceSetupDraft; changedIds: string[] } {
  const current = draft.rules.decisions
  const match = matchRuleRows(current, plan.items)
  // A member row moved into a file without its own `when` takes the plan's line for that file.
  const whenByFile = new Map(
    plan.items.flatMap((item) =>
      item.ruleFile !== undefined && item.when !== undefined
        ? [[foldWorkspacePath(item.ruleFile), item.when] as const]
        : []
    )
  )
  const memberPlace = (mine: WorkspaceSetupRuleDecision) => {
    const inFile = mine.action === 'move-to-rules' && mine.ruleFile !== null
    const memberFileWhen = inFile
      ? draft.rules.fileWhen?.[foldWorkspacePath(mine.ruleFile ?? '')]
      : undefined
    const fileWhen =
      inFile && mine.when === undefined
        ? whenByFile.get(foldWorkspacePath(mine.ruleFile ?? ''))
        : undefined
    const when = memberFileWhen ?? mine.when ?? fileWhen
    return { action: mine.action, ruleFile: mine.ruleFile, ...(when !== undefined ? { when } : {}) }
  }
  const changedIds: string[] = []
  const decisions = plan.items.map((item, index) => {
    const next = decisionFromItem(item, draft.kind)
    const row = match.get(index)
    const mine = row === undefined ? undefined : current[row]
    const placed = DESTINATION_FIELDS.some((field) => edited(mine, field))
    const { action, ruleFile, when, ...rest } = next
    // A file whose `when` the member set keeps it for every agent row placed in it.
    const memberWhen =
      ruleFile !== null ? draft.rules.fileWhen?.[foldWorkspacePath(ruleFile)] : undefined
    const agentWhen = memberWhen ?? when
    const place =
      placed && mine
        ? memberPlace(mine)
        : { action, ruleFile, ...(agentWhen !== undefined ? { when: agentWhen } : {}) }
    const decision: WorkspaceSetupRuleDecision = {
      ...rest,
      ...place,
      included: includedFor(item, mine, options),
      ...(mine?.removed && edited(mine, 'removed') ? { removed: true } : {}),
      ...(mine?.memberEdits?.length ? { memberEdits: mine.memberEdits } : {})
    }
    if (!mine || !sameDestination(mine, decision)) {
      changedIds.push(decision.id)
    }
    return decision
  })
  const matched = new Set(match.values())
  const kept = current.flatMap((row, index) =>
    !matched.has(index) && (row.memberEdits?.length ?? 0) > 0
      ? [{ ...row, ...memberPlace(row) }]
      : []
  )
  return {
    draft: { ...draft, rules: { ...draft.rules, decisions: [...decisions, ...kept] } },
    changedIds
  }
}

export function mergeRulePlanIntoDraft(
  draft: WorkspaceSetupDraft,
  plan: RulePlan,
  options: RulePlanMergeOptions = {}
): WorkspaceSetupDraft {
  return mergeRulePlan(draft, plan, options).draft
}
