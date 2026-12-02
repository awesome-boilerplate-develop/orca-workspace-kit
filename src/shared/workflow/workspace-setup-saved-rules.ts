// A rerun's saved rules (spec 3.5, "Update with wizard"): the bullets already in the workspace become rows of the
// Rules table, each anchored to its exact offsets in the file it was read from, and Apply writes the table back as
// splices of exactly those ranges. Pure; the renderer reads the files, the plan builder and the host's `splice-file`
// edit do the rest.
import { foldWorkspacePath, ruleFileError } from '../workspace-kit/workspace-repo-folder'
import { readWorkspaceRuleFile } from '../workspace-kit/workspace-rule-file'
import { instructionRuleLines } from '../workspace-kit/workspace-instructions-blocks'
import type { InstructionsRowChange } from '../workspace-kit/workspace-instructions-splices'
import { ruleLineText, readRuleFile, type RuleLine } from '../workspace-kit/workspace-rule-lines'
import type { RuleLineChange } from '../workspace-kit/workspace-rule-file-splices'
import { getDiskBaselineSignature } from '../file-write/disk-baseline-signature'
import { readWorkspaceInstructions } from '../workspace-kit/workspace-instructions'
import {
  draftFromWorkspaceConfig,
  MAX_RULE_TEXT_CHARS,
  type WorkspaceSavedRuleAnchor,
  type WorkspaceSetupDraft,
  type WorkspaceSetupRuleDecision
} from './workspace-setup-draft'
import { alwaysRuleTarget, ruleFileWhen, ruleTableOutputs } from './workspace-setup-rule-outputs'

export type SavedRuleFileText = { file: string; text: string }

export type SavedRuleSources = {
  /** The text of `.workspace/instructions.md`. */
  instructionsText: string
  /** The `.workspace/rules/` files, each with the text read from disk. */
  ruleFiles: readonly SavedRuleFileText[]
}

/** More saved rules than this are shown read-only: the Rules pane never holds a part of a file's rules. */
export const MAX_SAVED_RULE_ROWS = 500
const MAX_SAVED_LINE_CHARS = 4000

function ruleRowText(line: RuleLine): string | null {
  // A longer bullet cannot be edited as a row without being cut; it stays a line nobody touches.
  return line.text.length <= MAX_RULE_TEXT_CHARS && line.raw.length <= MAX_SAVED_LINE_CHARS
    ? line.text
    : null
}

function savedRow(
  id: string,
  text: string,
  anchor: WorkspaceSavedRuleAnchor
): WorkspaceSetupRuleDecision {
  return {
    id,
    title: text,
    action:
      anchor.place === 'always' ? 'always' : anchor.place === 'docs' ? 'doc-link' : 'move-to-rules',
    ruleFile: anchor.place === 'rule' ? (anchor.file ?? null) : null,
    included: true,
    saved: anchor
  }
}

const anchorOf = (
  place: WorkspaceSavedRuleAnchor['place'],
  line: RuleLine,
  file?: string
): WorkspaceSavedRuleAnchor => ({
  place,
  ...(file === undefined ? {} : { file }),
  line: line.raw,
  nth: line.nth,
  start: line.start,
  end: line.end
})

/**
 * Every bullet saved in the workspace as a row: Every task lines, each rule line of each `rules/` file (rows carry the
 * file's `when`), then doc links. Lines that are not top-level bullets are not rows and are never touched. `readOnly`
 * when there are more rows than the pane holds: then no row is made, so none can be edited from a cut list.
 */
export function savedRuleDecisions(sources: SavedRuleSources): {
  rows: WorkspaceSetupRuleDecision[]
  readOnly: boolean
} {
  const rows: WorkspaceSetupRuleDecision[] = []
  const instructions = instructionRuleLines(sources.instructionsText)
  instructions?.always.forEach((line, index) => {
    const text = ruleRowText(line)
    if (text !== null) {
      rows.push(savedRow(`saved:always:${index}`, text, anchorOf('always', line)))
    }
  })
  // Names that differ only by case are one file to the draft (and on some disks): neither is edited, so no edit can land on
  // the other.
  const foldedCount = new Map<string, number>()
  for (const { file } of sources.ruleFiles) {
    const key = foldWorkspacePath(file)
    foldedCount.set(key, (foldedCount.get(key) ?? 0) + 1)
  }
  const files = [...sources.ruleFiles]
    .filter(({ file }) => foldedCount.get(foldWorkspacePath(file)) === 1)
    .sort((a, b) => a.file.localeCompare(b.file))
  for (const { file, text } of files) {
    const rule = readWorkspaceRuleFile(text)
    const read = readRuleFile(text)
    if (!rule.ok || !read || ruleFileError(file) !== null) {
      continue
    }
    read.rules.forEach((line, index) => {
      const lineText = ruleRowText(line)
      if (lineText !== null) {
        rows.push({
          ...savedRow(`saved:rule:${file}:${index}`, lineText, anchorOf('rule', line, file)),
          when: rule.when
        })
      }
    })
  }
  instructions?.docs.forEach((line, index) => {
    const text = ruleRowText(line)
    if (text !== null) {
      rows.push(savedRow(`saved:docs:${index}`, text, anchorOf('docs', line)))
    }
  })
  return rows.length > MAX_SAVED_RULE_ROWS
    ? { rows: [], readOnly: true }
    : { rows, readOnly: false }
}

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
    const staying =
      destination.kind === 'rule'
        ? anchor.place === 'rule' &&
          foldWorkspacePath(destination.file) === foldWorkspacePath(anchor.file ?? '')
        : destination.kind === anchor.place
    if (staying && row.title === ruleLineText(anchor.line)) {
      continue
    }
    const change = {
      start: anchor.start,
      end: anchor.end,
      was: anchor.line,
      text: staying ? row.title : null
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
  const base = draftFromWorkspaceConfig(parsed.config, {
    docLinks: parsed.docLinks,
    rules: [],
    alwaysLines: readOnly ? [] : parsed.alwaysLines
  })
  const signed = new Set(decisions.flatMap((row) => (row.saved?.file ? [row.saved.file] : [])))
  return {
    draft: {
      ...base,
      rules: { ...base.rules, decisions, ...(readOnly ? { savedReadOnly: true } : {}) }
    },
    ruleSignatures: Object.fromEntries(
      ruleFiles
        .filter((rule) => signed.has(rule.file))
        .map((rule) => [foldWorkspacePath(rule.file), getDiskBaselineSignature(rule.text)])
    )
  }
}
