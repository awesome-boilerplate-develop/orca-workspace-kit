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
    ...(item.source !== undefined ? { source: item.source } : {}),
    origin: item.origin
  }
}

const textKey = (text: string): string => text.trim().replace(/\s+/g, ' ').toLowerCase()

/** A rewording close enough to be the same rule: share of the longer text's words the two have in common. */
const SAME_RULE_SIMILARITY = 0.6
const MAX_ALIASES = 16

function words(text: string): Set<string> {
  return new Set(
    textKey(text)
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length > 1)
  )
}

function similarity(a: string, b: string): number {
  const left = words(a)
  const right = words(b)
  const size = Math.max(left.size, right.size)
  if (size === 0) {
    return 0
  }
  let shared = 0
  for (const word of left) {
    shared += right.has(word) ? 1 : 0
  }
  return shared / size
}

/** Every text a row has been known by (its title, the agent's earlier wordings, the text before a member edit). */
const rowTexts = (row: WorkspaceSetupRuleDecision): string[] => [row.title, ...(row.aliases ?? [])]
const rowIds = (row: WorkspaceSetupRuleDecision): string[] => [row.id, ...(row.planIds ?? [])]
/** A saved rule is as much the member's as one they edited: no agent plan moves, rewords or drops it. */
const memberTouched = (row: WorkspaceSetupRuleDecision): boolean =>
  (row.memberEdits?.length ?? 0) > 0 || row.saved !== undefined

type RuleRowMatch = { rows: Map<number, number>; held: Set<number> }

/**
 * Pairs plan items with current rows: by any id the row answered to, then by any text it was known by (one row and
 * one item), then a rewording of the one row the member removed. An item that may reword a row the member kept or
 * changed (or several) is held for the member instead of guessed.
 */
function matchRuleRows(
  current: readonly WorkspaceSetupRuleDecision[],
  items: RulePlan['items']
): RuleRowMatch {
  const rowById = new Map<string, number>()
  current.forEach((row, index) => rowIds(row).forEach((id) => rowById.set(id, index)))
  const rows = new Map<number, number>()
  const used = new Set<number>()
  items.forEach((item, index) => {
    const row = rowById.get(item.id)
    if (row !== undefined && !used.has(row)) {
      rows.set(index, row)
      used.add(row)
    }
  })
  const free = (): number[] => items.map((_, index) => index).filter((index) => !rows.has(index))
  for (const index of free()) {
    const key = textKey(items[index].text)
    const candidates = current.flatMap((row, position) =>
      !used.has(position) && rowTexts(row).some((text) => textKey(text) === key) ? [position] : []
    )
    const twins = free().filter((other) => textKey(items[other].text) === key)
    if (candidates.length === 1 && twins.length === 1) {
      rows.set(index, candidates[0])
      used.add(candidates[0])
    }
  }
  const held = new Set<number>()
  const removedTexts = new Set(
    current.flatMap((row) => (row.removed === true ? rowTexts(row).map(textKey) : []))
  )
  for (const index of free()) {
    // An exact repeat of a rule the member removed (a second copy in the plan too) never comes back by itself.
    if (removedTexts.has(textKey(items[index].text))) {
      held.add(index)
      continue
    }
    const similar = current.flatMap((row, position) =>
      !used.has(position) &&
      memberTouched(row) &&
      rowTexts(row).some((text) => similarity(text, items[index].text) >= SAME_RULE_SIMILARITY)
        ? [position]
        : []
    )
    // A rewording of the one rule the member removed stays removed; one that may repeat a rule the member kept or
    // changed (or several) waits for the member, so no member decision moves to another rule by a guess.
    if (similar.length === 1 && current[similar[0]].removed === true) {
      rows.set(index, similar[0])
      used.add(similar[0])
    } else if (similar.length > 0) {
      held.add(index)
    }
  }
  return { rows, held }
}

/** Whether the turn now merged was started by the member (typed or a chip): its suggestions are written. */
export function ruleSuggestionsAsked(chat: { ownTurn?: { after: number | null } | null }): boolean {
  return !chat.ownTurn
}

/** Whether the turn that ended at `turnEndedAt` is the one Aurox's own prompt started (not the turn before it). */
export function ownTurnEnded(
  ownTurn: { after: number | null },
  turnEndedAt: number | null
): boolean {
  return turnEndedAt !== null && turnEndedAt !== ownTurn.after
}

export type RulePlanMergeOptions = {
  /** The plan answers the member's request for suggestions: its new suggestions are written. */
  acceptSuggestions?: boolean
}

const DESTINATION_FIELDS = ['action', 'ruleFile', 'when'] as const

const edited = (row: WorkspaceSetupRuleDecision | undefined, field: string): boolean =>
  row?.saved !== undefined || (row?.memberEdits ?? []).some((entry) => entry === field)

/**
 * Whether Apply writes a row. A row already shown keeps what it had (the member's choice, or held). A new one is
 * written when the member typed or asked for it, or it comes from AGENTS.md; an agent's own suggestion only when it
 * answers a request for suggestions; a possible rewording of a rule the member changed waits for the member.
 */
function includedFor(
  item: RulePlan['items'][number],
  mine: WorkspaceSetupRuleDecision | undefined,
  held: boolean,
  options: RulePlanMergeOptions
): boolean {
  if (mine) {
    return mine.included !== false
  }
  if (held) {
    return false
  }
  return item.origin !== 'suggested' || options.acceptSuggestions === true
}

function withAlias(
  list: readonly string[] | undefined,
  text: string,
  except: string
): string[] | undefined {
  const known = new Set((list ?? []).map(textKey))
  if (textKey(text) === textKey(except) || known.has(textKey(text))) {
    return list?.length ? [...list] : undefined
  }
  return [...(list ?? []), text].slice(-MAX_ALIASES)
}

const sameDestination = (a: WorkspaceSetupRuleDecision, b: WorkspaceSetupRuleDecision): boolean =>
  a.title === b.title && a.action === b.action && a.ruleFile === b.ruleFile && a.when === b.when

/**
 * The Rules pane follows each rule plan the agent writes (3.5), in plan order. An item finds its row by any id or text
 * the row was known by, or as a rewording of a row the member changed or removed; line numbers are not trusted (they
 * shift between rewrites). What the member set on a row wins: its text, its place (action, file, `when`), its
 * inclusion and its removal (a removed row stays removed whatever id or wording the agent gives it). A member row nothing
 * matches unambiguously stays as its own row at the end and the plan's item is added beside it. `changedIds`: rows
 * new or moved by this plan, for the table to point out. `rules.skipped` is the member's and is left as it is.
 */
export function mergeRulePlan(
  draft: WorkspaceSetupDraft,
  plan: RulePlan,
  options: RulePlanMergeOptions = {}
): { draft: WorkspaceSetupDraft; changedIds: string[] } {
  const current = draft.rules.decisions
  const { rows: match, held } = matchRuleRows(current, plan.items)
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
    // A matched row keeps its own id (Undo and edits target it) and remembers the plan's id and wording.
    const id = mine?.id ?? rest.id
    const planIds =
      mine && item.id !== mine.id ? [...new Set([...(mine.planIds ?? []), item.id])] : mine?.planIds
    const title = mine && edited(mine, 'title') ? mine.title : rest.title
    const aliases = mine
      ? withAlias(withAlias(mine.aliases, mine.title, title), item.text, title)
      : undefined
    const decision: WorkspaceSetupRuleDecision = {
      ...rest,
      id,
      title,
      ...place,
      included: includedFor(item, mine, held.has(index), options),
      ...(mine?.removed ? { removed: true } : {}),
      ...(mine?.memberEdits?.length ? { memberEdits: mine.memberEdits } : {}),
      ...(mine?.saved ? { saved: mine.saved } : {}),
      ...(planIds?.length ? { planIds } : {}),
      ...(aliases?.length ? { aliases } : {})
    }
    if (!mine || !sameDestination(mine, decision)) {
      changedIds.push(decision.id)
    }
    return decision
  })
  const matched = new Set(match.values())
  const kept = current.flatMap((row, index) =>
    !matched.has(index) && memberTouched(row) ? [{ ...row, ...memberPlace(row) }] : []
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
