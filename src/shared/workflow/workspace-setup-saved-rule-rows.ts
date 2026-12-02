// Reading the saved workspace's bullets for the Rules table: each plain one-line bullet becomes a row anchored to its
// exact offsets; every other saved bullet (more than one line, inline HTML, a task box, a file whose name collides by
// case, too long) is listed read-only with its reason and is never touched.
import { readWorkspaceInstructions } from '../workspace-kit/workspace-instructions'
import { instructionRuleLines } from '../workspace-kit/workspace-instructions-blocks'
import { readWorkspaceRuleFile } from '../workspace-kit/workspace-rule-file'
import { readRuleFile, type RuleLine } from '../workspace-kit/workspace-rule-lines'
import { foldWorkspacePath, ruleFileError } from '../workspace-kit/workspace-repo-folder'
import {
  MAX_RULE_TEXT_CHARS,
  type WorkspaceSavedRuleAnchor,
  type WorkspaceSetupRuleDecision
} from './workspace-setup-draft'
import {
  MAX_READ_ONLY_DISPLAY_CHARS,
  MAX_READ_ONLY_DISPLAY_ROWS,
  type SavedLockReason,
  type SavedReadOnlyRule
} from './workspace-setup-read-only-rules'

export type SavedRuleFileText = { file: string; text: string }

export type SavedRuleSources = {
  /** The text of `.workspace/instructions.md`. */
  instructionsText: string
  /** The `.workspace/rules/` files, each with the text read from disk. */
  ruleFiles: readonly SavedRuleFileText[]
}

/** More saved rules than this are shown read-only: the Rules pane never holds a part of a file's rules. */
export const MAX_SAVED_RULE_ROWS = 500
export const MAX_SAVED_LINE_CHARS = 4000

type Place = WorkspaceSavedRuleAnchor['place']

type SavedLine =
  | { place: Place; file?: string; when?: string; line: RuleLine; locked?: undefined }
  | { place: Place; file?: string; text: string; locked: SavedLockReason }

const rowTextOf = (line: RuleLine): string | null =>
  line.text.length <= MAX_RULE_TEXT_CHARS && line.raw.length <= MAX_SAVED_LINE_CHARS
    ? line.text
    : null

export function savedRow(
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

const anchorOf = (place: Place, line: RuleLine, file?: string): WorkspaceSavedRuleAnchor => ({
  place,
  ...(file === undefined ? {} : { file }),
  line: line.raw,
  nth: line.nth,
  start: line.start,
  end: line.end
})

type Parsed = {
  rules: RuleLine[]
  locked: { start: number; text: string; reason: SavedLockReason }[]
}

/** A place's lines in file order: rule lines and locked bullets; `forceLock` locks the rule lines too. */
function lines(
  place: Place,
  parsed: Parsed,
  extra: { file?: string; when?: string; forceLock?: SavedLockReason }
): SavedLine[] {
  const { file, when, forceLock } = extra
  const where = file === undefined ? {} : { file }
  const found: { start: number; entry: SavedLine }[] = [
    ...parsed.rules.map((line) => ({
      start: line.start,
      entry:
        forceLock || rowTextOf(line) === null
          ? ({ place, ...where, text: line.text, locked: forceLock ?? 'too-long' } as const)
          : ({ place, ...where, ...(when === undefined ? {} : { when }), line } as const)
    })),
    ...parsed.locked.map((line) => ({
      start: line.start,
      entry: { place, ...where, text: line.text, locked: forceLock ?? line.reason } as const
    }))
  ]
  return found.sort((a, b) => a.start - b.start).map(({ entry }) => entry)
}

/** Every saved bullet in reading order: Every task lines, each rule file's lines, then doc links. */
function savedLinesOf(sources: SavedRuleSources): SavedLine[] {
  const found: SavedLine[] = []
  const instructions = instructionRuleLines(sources.instructionsText)
  const hasBlock = readWorkspaceInstructions(sources.instructionsText)
  if (!instructions && hasBlock.ok && hasBlock.generatedLines !== null) {
    // The generated block's markers are not standalone Markdown blocks: nothing in the file is edited.
    found.push({ place: 'always', file: 'instructions.md', text: '', locked: 'unreadable' })
  }
  if (instructions) {
    found.push(
      ...lines('always', { rules: instructions.always, locked: instructions.lockedAlways }, {})
    )
  }
  // Names that differ only by case may be one file on some disks: their rules are listed but no edit can land on either.
  const foldedCount = new Map<string, number>()
  for (const { file } of sources.ruleFiles) {
    const key = foldWorkspacePath(file)
    foldedCount.set(key, (foldedCount.get(key) ?? 0) + 1)
  }
  const files = [...sources.ruleFiles].sort((a, b) => a.file.localeCompare(b.file))
  for (const { file, text } of files) {
    const rule = readWorkspaceRuleFile(text)
    const read = readRuleFile(text)
    if (!rule.ok || ruleFileError(file) !== null) {
      continue
    }
    if (!read) {
      found.push({ place: 'rule', file, text: '', locked: 'unreadable' })
      continue
    }
    const collides = foldedCount.get(foldWorkspacePath(file)) !== 1
    found.push(
      ...lines('rule', read, {
        file,
        when: rule.when,
        ...(collides ? { forceLock: 'case-collision' as const } : {})
      })
    )
  }
  if (instructions) {
    found.push(...lines('docs', { rules: instructions.docs, locked: instructions.lockedDocs }, {}))
  }
  return found
}

/**
 * Every plain one-line saved bullet as a row (rows carry their file's `when`). `readOnly` when there are more rows
 * than the pane holds: then no row is made, so none can be edited from a cut list.
 */
export function savedRuleDecisions(sources: SavedRuleSources): {
  rows: WorkspaceSetupRuleDecision[]
  readOnly: boolean
} {
  const placeCount = new Map<string, number>()
  const rows: WorkspaceSetupRuleDecision[] = []
  for (const entry of savedLinesOf(sources)) {
    if (entry.locked) {
      continue
    }
    const { place, file, line, when } = entry
    const key = `${place}:${file ?? ''}`
    const index = placeCount.get(key) ?? 0
    placeCount.set(key, index + 1)
    const id = place === 'rule' ? `saved:rule:${file}:${index}` : `saved:${place}:${index}`
    rows.push({
      ...savedRow(id, line.text, anchorOf(place, line, file)),
      ...(when === undefined ? {} : { when })
    })
  }
  return rows.length > MAX_SAVED_RULE_ROWS
    ? { rows: [], readOnly: true }
    : { rows, readOnly: false }
}

/** What the read-only list shows, from the read: the locked bullets, or all of them when the pane is over its limit. */
export function savedRulesNotice(sources: SavedRuleSources, all: boolean): SavedReadOnlyRule[] {
  return savedLinesOf(sources)
    .filter((entry) => all || entry.locked)
    .slice(0, MAX_READ_ONLY_DISPLAY_ROWS)
    .map((entry) => ({
      place: entry.place,
      ...(entry.file === undefined ? {} : { file: entry.file }),
      text: (entry.locked ? entry.text : entry.line.text).slice(0, MAX_READ_ONLY_DISPLAY_CHARS),
      reason: entry.locked ?? 'over-limit'
    }))
}
