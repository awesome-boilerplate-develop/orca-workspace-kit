// A rerun's saved rules (spec 3.5, "Update with wizard"): the bullets already in the workspace become rows of the
// Rules table, each anchored to its exact offsets in the file it was read from, and Apply writes the table back as
// splices of exactly those ranges. Pure; the renderer reads the files, the plan builder and the host's `splice-file`
// edit do the rest.
import { foldWorkspacePath } from '../workspace-kit/workspace-repo-folder'
import type { InstructionsRowChange } from '../workspace-kit/workspace-instructions-splices'
import { ruleLineText } from '../workspace-kit/workspace-rule-lines'
import { ruleTextDependsOnItsFile } from '../workspace-kit/workspace-rule-text-links'
import type { LiveRuleRequirement } from '../workspace-kit/workspace-live-rule-requirement'
import { ruleBulletLine } from '../workspace-kit/workspace-rule-line-text'
import {
  WORKSPACE_INSTRUCTIONS_PATH,
  WORKSPACE_RULES_DIR
} from '../workspace-kit/workspace-managed-blocks'
import type { RuleLineChange } from '../workspace-kit/workspace-rule-file-splices'
import { getDiskBaselineSignature } from '../file-write/disk-baseline-signature'
import { readWorkspaceInstructions } from '../workspace-kit/workspace-instructions'
import {
  draftFromWorkspaceConfig,
  type WorkspaceSavedRuleAnchor,
  type WorkspaceSetupDraft,
  type WorkspaceSetupRuleDecision
} from './workspace-setup-draft'
import {
  MAX_SAVED_LINE_CHARS,
  MAX_SAVED_RULE_ROWS,
  savedRuleDecisions,
  savedRulesNotice,
  type SavedRuleFileText
} from './workspace-setup-saved-rule-rows'
import type { WorkspaceSetupPlanProblem } from './workspace-setup-plan-types'
import { alwaysRuleTarget, ruleFileWhen, ruleTableOutputs } from './workspace-setup-rule-outputs'
import { withKnownTeamDocs } from './workspace-setup-rules-team-docs'

type Destination = { kind: 'dropped' | 'kept' | 'always' | 'docs' } | { kind: 'rule'; file: string }

/**
 * Where Apply writes a saved row now. A row the table does not write (unticked, bound for a skill, a file without a
 * `when` yet) keeps its line as it is: a line only goes away when the member removed it or moved it somewhere Apply
 * writes.
 */
function destinationOf(draft: WorkspaceSetupDraft, row: WorkspaceSetupRuleDecision): Destination {
  if (row.removed === true) {
    return { kind: 'dropped' }
  }
  if (row.included === false) {
    return { kind: 'kept' }
  }
  switch (row.action) {
    case 'always':
    case 'keep':
      return alwaysRuleTarget(draft, row) ? { kind: 'always' } : { kind: 'kept' }
    case 'doc-link':
      return { kind: 'docs' }
    case 'move-to-rules':
      return row.ruleFile && (ruleFileWhen(draft.rules, row.ruleFile) ?? '').trim() !== ''
        ? { kind: 'rule', file: row.ruleFile }
        : { kind: 'kept' }
    case 'merge-skill':
      return { kind: 'kept' }
  }
}

function staysInPlace(destination: Destination, anchor: WorkspaceSavedRuleAnchor): boolean {
  return destination.kind === 'rule'
    ? anchor.place === 'rule' &&
        foldWorkspacePath(destination.file) === foldWorkspacePath(anchor.file ?? '')
    : destination.kind === anchor.place
}

/**
 * Saved rows the table moves to another file whose text depends on the file it sits in (a relative link, an image, a
 * `#anchor`, a reference, raw HTML). Apply refuses them: the copy would mean something else, or nothing, there.
 */
export function relativeLinkMoveProblems(draft: WorkspaceSetupDraft): WorkspaceSetupPlanProblem[] {
  if (draft.rules.skipped) {
    return []
  }
  return draft.rules.decisions.flatMap((row) => {
    const anchor = row.saved
    const destination = destinationOf(draft, row)
    const moves =
      anchor !== undefined &&
      (destination.kind === 'rule' ||
        destination.kind === 'always' ||
        destination.kind === 'docs') &&
      !staysInPlace(destination, anchor)
    // Every task and Docs are one file: a move between them keeps the text where it is read.
    const sameFile =
      anchor !== undefined &&
      anchor.place !== 'rule' &&
      (destination.kind === 'always' || destination.kind === 'docs')
    if (!moves || sameFile || !ruleTextDependsOnItsFile(row.title)) {
      return []
    }
    const from = anchor.place === 'rule' ? `rules/${anchor.file ?? ''}` : 'instructions.md'
    return [
      {
        field: `rules.${row.id}`,
        message: `“${row.title}” has a relative link; edit it by hand or keep it in ${from}.`
      }
    ]
  })
}

/** The place a moved row's rule is written to, and its text as the bullet reads there. */
function movedTo(destination: Destination, title: string): LiveRuleRequirement {
  const text = ruleLineText(ruleBulletLine(title)) ?? title
  return destination.kind === 'rule'
    ? { path: `${WORKSPACE_RULES_DIR}/${destination.file}`, place: 'rule', text }
    : {
        path: WORKSPACE_INSTRUCTIONS_PATH,
        place: destination.kind === 'docs' ? 'docs' : 'always',
        text
      }
}

const savedRows = (
  draft: WorkspaceSetupDraft,
  place: WorkspaceSavedRuleAnchor['place']
): WorkspaceSetupRuleDecision[] => draft.rules.decisions.filter((row) => row.saved?.place === place)

export type SavedRuleFileChanges = {
  file: string
  changes: RuleLineChange[]
  /** Bullet lines added at the end, unless a surviving line has their text. */
  append: string[]
}

export type SavedRuleChanges = {
  /** Every task and Docs lines edited or removed. */
  instructions: InstructionsRowChange[]
  /** One entry per saved rule file the table has rows of (changes may be empty). */
  files: SavedRuleFileChanges[]
}

/**
 * What the table changes in the saved files, as exact line ranges: a row edited in place keeps its range with new
 * text, a removed or moved-away row is cut. Rows moved or added into a saved rule file ride as appended lines. A row the
 * table does not write (unticked, bound for a skill, a file without a `when` yet) keeps its line as it is.
 */
export function savedRuleChanges(draft: WorkspaceSetupDraft): SavedRuleChanges {
  if (draft.rules.skipped) {
    return { instructions: [], files: [] }
  }
  const instructions: InstructionsRowChange[] = []
  const files = new Map<string, SavedRuleFileChanges>()
  for (const row of savedRows(draft, 'rule')) {
    const file = row.saved?.file
    if (file !== undefined && !files.has(foldWorkspacePath(file))) {
      files.set(foldWorkspacePath(file), { file, changes: [], append: [] })
    }
  }
  for (const row of draft.rules.decisions) {
    const anchor = row.saved
    if (!anchor) {
      continue
    }
    const destination = destinationOf(draft, row)
    if (destination.kind === 'kept') {
      continue
    }
    const staying = staysInPlace(destination, anchor)
    if (staying && row.title === ruleLineText(anchor.line)) {
      continue
    }
    const change = {
      start: anchor.start,
      end: anchor.end,
      was: anchor.line,
      text: staying ? row.title : null,
      ...(staying || destination.kind === 'dropped'
        ? {}
        : { movedTo: movedTo(destination, row.title) })
    }
    if (anchor.place === 'rule') {
      files.get(foldWorkspacePath(anchor.file ?? ''))?.changes.push(change)
    } else {
      instructions.push({ place: anchor.place, ...change })
    }
  }
  for (const rule of ruleTableOutputs(draft).files) {
    files
      .get(foldWorkspacePath(rule.file))
      ?.append.push(...rule.content.split('\n').filter((line) => line !== ''))
  }
  return { instructions, files: [...files.values()] }
}

/** Folded names of every saved rule file with rows (their text is needed to plan the edit). */
export function savedRuleFileNames(draft: WorkspaceSetupDraft): string[] {
  const names = new Map<string, string>()
  for (const row of savedRows(draft, 'rule')) {
    if (row.saved?.file !== undefined) {
      names.set(foldWorkspacePath(row.saved.file), row.saved.file)
    }
  }
  return [...names.values()]
}

/**
 * The saved `.workspace/` files as a draft: settings from the instructions, and every saved rule as a row. Also the
 * signature of each rule file with rows (by folded name), which fences Apply's edit of that file. Null when the
 * instructions do not read.
 */
export function savedWorkspaceDraft(
  instructionsText: string,
  ruleFiles: readonly SavedRuleFileText[]
): { draft: WorkspaceSetupDraft; ruleSignatures: Record<string, string> } | null {
  const parsed = readWorkspaceInstructions(instructionsText)
  if (!parsed.ok) {
    return null
  }
  const { rows: decisions, readOnly: tooMany } = savedRuleDecisions({ instructionsText, ruleFiles })
  const readOnly =
    tooMany ||
    parsed.alwaysLines.length > MAX_SAVED_RULE_ROWS ||
    parsed.alwaysLines.some((line) => line.length > MAX_SAVED_LINE_CHARS)
  // Applied team docs are known: a doc link into one the member then removes reads as broken (3.5).
  const base = withKnownTeamDocs(
    draftFromWorkspaceConfig(parsed.config, {
      docLinks: parsed.docLinks,
      rules: [],
      alwaysLines: readOnly ? [] : parsed.alwaysLines
    })
  )
  const notice = savedRulesNotice({ instructionsText, ruleFiles }, readOnly)
  const signed = new Set(decisions.flatMap((row) => (row.saved?.file ? [row.saved.file] : [])))
  return {
    draft: {
      ...base,
      rules: {
        ...base.rules,
        decisions,
        ...(readOnly ? { savedReadOnly: true } : {}),
        ...(notice.length > 0 ? { savedReadOnlyRows: notice } : {})
      }
    },
    ruleSignatures: Object.fromEntries(
      ruleFiles
        .filter((rule) => signed.has(rule.file))
        .map((rule) => [foldWorkspacePath(rule.file), getDiskBaselineSignature(rule.text)])
    )
  }
}
