// The Rules step's draft rows (3.5): the decision table the rule plan fills and Apply writes.
/** 3.5. The agent's rule plan fills the decision table; Apply writes it (workspace-setup-rule-outputs). */
/** `keep`: stays in AGENTS.md (multi-repo, a rule already there); `always`: the instructions' Always section. */
export type WorkspaceSetupRuleAction =
  | 'keep'
  | 'always'
  | 'move-to-rules'
  | 'doc-link'
  | 'merge-skill'

export type WorkspaceSetupRuleDecision = {
  id: string
  title: string
  action: WorkspaceSetupRuleAction
  /** `move-to-rules`: the file under `.workspace/rules/` it lands in. */
  ruleFile: string | null
  /** `move-to-rules`: the `when` line for that file (rule plan, 3.12). */
  when?: string
  /** Set once the member changes the row; a later rule plan keeps the member's whole decision. */
  memberEdits?: WorkspaceSetupRuleField[]
  /** The `AGENTS.md` line the rule came from; a rule plan that renames the id still finds the row. */
  sourceLine?: number
  /** Where the rule plan found it: a multi-repo `keep` already in `AGENTS.md` needs no write. */
  origin?: 'agents-md' | 'chat' | 'suggested'
  /**
   * False: held, not written until the member adds it (a suggestion nobody asked for, or an agent row that may
   * repeat one the member changed or removed). Absent is included.
   */
  included?: boolean
  /** Plan item ids this row answered to besides `id`, which stays the row's own (Undo and edits target it). */
  planIds?: string[]
  /** Earlier texts of the row (the agent's and the member's), so a reworded or re-id'd plan item still finds it. */
  aliases?: string[]
  /** The member removed the row; kept so a later rule plan does not bring it back. */
  removed?: boolean
  /** The team doc a suggestion was drawn from (3.5), shown while it is a suggestion; never written to any file. */
  source?: string
  /** A rule already saved in the workspace (a rerun): the line Apply edits, moves or removes when the row changes. */
  saved?: WorkspaceSavedRuleAnchor
}

/**
 * Where a saved rule is written: a bullet of the instructions' Every task or Docs section, or of a `rules/` file.
 * `start`/`end` are the line's exact offsets in the file it was read from (Apply splices that range and nothing
 * else); `line` is the line as written and `nth` which of the identical lines in that place it is (identity only).
 */
export type WorkspaceSavedRuleAnchor = {
  place: 'always' | 'docs' | 'rule'
  /** `place: 'rule'`: the file under `.workspace/rules/`. */
  file?: string
  line: string
  nth: number
  start: number
  end: number
}

export type WorkspaceSetupRuleField =
  | 'title'
  | 'action'
  | 'ruleFile'
  | 'when'
  | 'included'
  | 'removed'

/** The rule plan's limits, kept for what the member types too: a longer field never reaches the session. */
export const MAX_RULE_WHEN_CHARS = 200
export const MAX_RULE_FILE_CHARS = 80
export const MAX_RULE_TEXT_CHARS = 400

/**
 * A `.workspace/rules/<file>` Apply creates or updates. `intent: 'create'` (a new rule): a file already there is a
 * collision to resolve, never a target; absent intent updates a file there and creates a missing one.
 */
export type WorkspaceSetupRuleFile = {
  file: string
  when: string
  content: string
  intent?: 'create' | 'update'
  /** From the Rules table: `content` lines are added to a file already there, which keeps its `when` and body. */
  addLines?: boolean
}
