// A rerun's saved rules (spec 3.5, "Update with wizard"): the bullets already in the workspace become rows of the
// Rules table, and Apply writes the table back to exactly those lines. Pure; the renderer reads the files, the plan
// builder and the host's `rule-lines` edit do the rest.
import type { WorkspaceDocLink } from '../workspace-kit/workspace-instructions-body'
import { foldWorkspacePath, ruleFileError } from '../workspace-kit/workspace-repo-folder'
import { splitFrontmatter } from '../workspace-kit/markdown-frontmatter-split'
import { readWorkspaceRuleFile } from '../workspace-kit/workspace-rule-file'
import {
  readRuleLines,
  ruleLineText,
  withRuleLineText,
  type RuleLinesEdit
} from '../workspace-kit/workspace-rule-lines'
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
  /** The instructions' Every task lines, as written. */
  alwaysLines: readonly string[]
  /** The instructions' Docs section lines. */
  docLinks: readonly WorkspaceDocLink[]
  /** The `.workspace/rules/` files, each with the text read from disk. */
  ruleFiles: readonly SavedRuleFileText[]
}

function ruleRowText(raw: string): string | null {
  const text = ruleLineText(raw)
  // A longer bullet cannot be edited as a row without being cut; it stays a line nobody touches.
  return text !== null && text.length <= MAX_RULE_TEXT_CHARS ? text : null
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

/**
 * Every bullet saved in the workspace as a row: Every task lines, each rule line of each `rules/` file (rows carry the
 * file's `when`), then doc links. Lines that are not top-level bullets are not rows and are never touched.
 */
export function savedRuleDecisions(sources: SavedRuleSources): WorkspaceSetupRuleDecision[] {
  const rows: WorkspaceSetupRuleDecision[] = []
  sources.alwaysLines.forEach((line, index) => {
    const text = ruleRowText(line)
    if (text !== null) {
      rows.push(savedRow(`saved:always:${index}`, text, { place: 'always', line, nth: 0 }))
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
    const body = splitFrontmatter(text)?.body
    if (!rule.ok || body === undefined || ruleFileError(file) !== null) {
      continue
    }
    readRuleLines(body).forEach((line, index) => {
      const lineText = ruleRowText(line.raw)
      if (lineText !== null) {
        rows.push({
          ...savedRow(`saved:rule:${file}:${index}`, lineText, {
            place: 'rule',
            file,
            line: line.raw,
            nth: line.nth
          }),
          when: rule.when
        })
      }
    })
  }
  sources.docLinks.forEach((link, index) => {
    const text = 'line' in link ? ruleRowText(link.line) : null
    if (text !== null && 'line' in link) {
      rows.push(savedRow(`saved:docs:${index}`, text, { place: 'docs', line: link.line, nth: 0 }))
    }
  })
  return rows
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

const sameAnchor = (a: WorkspaceSavedRuleAnchor, place: string, line: string, nth: number) =>
  a.place === place && a.line === line && a.nth === nth

/**
 * A section's saved lines after the table's changes, in their order: untouched lines as written, an edited bullet with
 * its marker kept, removed and moved-away ones gone. New rows are added after these (ruleTableOutputs).
 */
function sectionLinesAfter<T>(
  draft: WorkspaceSetupDraft,
  place: 'always' | 'docs',
  items: readonly T[],
  lineOf: (item: T) => string,
  withText: (item: T, text: string) => T
): T[] {
  const rows = savedRows(draft, place)
  return items.flatMap((item) => {
    const row = rows.find((candidate) =>
      candidate.saved ? sameAnchor(candidate.saved, place, lineOf(item), 0) : false
    )
    if (!row) {
      return [item]
    }
    const destination = destinationOf(draft, row)
    if (destination.kind === 'kept') {
      return [item]
    }
    if (destination.kind !== place) {
      return []
    }
    return [row.title === ruleLineText(lineOf(item)) ? item : withText(item, row.title)]
  })
}

/** The instructions' Every task lines the table leaves in place (edited ones changed), before any new row. */
export function savedAlwaysLinesAfter(draft: WorkspaceSetupDraft): string[] {
  if (draft.rules.skipped) {
    return [...(draft.rules.alwaysLines ?? [])]
  }
  return sectionLinesAfter(
    draft,
    'always',
    draft.rules.alwaysLines ?? [],
    (line) => line,
    (line, text) => withRuleLineText(line, text)
  )
}

/** The instructions' Docs lines the table leaves in place (edited ones changed), before any new row. */
export function savedDocLinksAfter(draft: WorkspaceSetupDraft): WorkspaceDocLink[] {
  if (draft.rules.skipped) {
    return [...draft.docs.links]
  }
  return sectionLinesAfter(
    draft,
    'docs',
    draft.docs.links,
    (link) => ('line' in link ? link.line : ''),
    (link, text) =>
      'line' in link ? { line: withRuleLineText(link.line, text), target: null } : link
  )
}

export type RuleFileLineEdit = { file: string; edit: RuleLinesEdit }

/**
 * Per saved rule file the table touches: its rows' line changes, and the lines of rows moved or added into it (they
 * go at the end). Files with nothing to change are left out; every file here is edited line by line, never replaced.
 */
export function ruleFileLineEdits(draft: WorkspaceSetupDraft): RuleFileLineEdit[] {
  if (draft.rules.skipped) {
    return []
  }
  const anchored = savedRows(draft, 'rule').filter((row) => row.saved?.file !== undefined)
  const files = new Map<string, { file: string; edit: RuleLinesEdit }>()
  for (const row of anchored) {
    const file = row.saved?.file ?? ''
    const key = foldWorkspacePath(file)
    if (!files.has(key)) {
      files.set(key, { file, edit: { changes: [], append: [] } })
    }
  }
  const added = new Map(
    ruleTableOutputs(draft).files.map((rule) => [foldWorkspacePath(rule.file), rule] as const)
  )
  for (const row of anchored) {
    const anchor = row.saved
    if (!anchor || anchor.file === undefined) {
      continue
    }
    const target = files.get(foldWorkspacePath(anchor.file))
    const destination = destinationOf(draft, row)
    const staying =
      destination.kind === 'rule' &&
      foldWorkspacePath(destination.file) === foldWorkspacePath(anchor.file)
    if (destination.kind === 'kept' || (staying && row.title === ruleLineText(anchor.line))) {
      continue
    }
    target?.edit.changes.push({
      from: anchor.line,
      nth: anchor.nth,
      text: staying ? row.title : null
    })
  }
  for (const [key, target] of files) {
    const rule = added.get(key)
    if (rule) {
      target.edit.append.push(...rule.content.split('\n').filter((line) => line !== ''))
    }
  }
  return [...files.values()].filter(({ edit }) => edit.changes.length > 0 || edit.append.length > 0)
}

export type RuleFileLinePasses = {
  file: string
  /** Lines edited in place and lines added: nothing is lost if this is all that lands. */
  add: RuleLinesEdit | null
  /** Lines removed, written only once every add has landed. */
  remove: RuleLinesEdit | null
}

/** {@link ruleFileLineEdits} split so no line leaves a file before the lines that replace it are written. */
export function ruleFileLinePasses(draft: WorkspaceSetupDraft): RuleFileLinePasses[] {
  return ruleFileLineEdits(draft).map(({ file, edit }) => {
    const add: RuleLinesEdit = {
      changes: edit.changes.filter((change) => change.text !== null),
      append: edit.append
    }
    const remove: RuleLinesEdit = {
      changes: edit.changes.filter((change) => change.text === null),
      append: []
    }
    return {
      file,
      add: add.changes.length > 0 || add.append.length > 0 ? add : null,
      remove: remove.changes.length > 0 ? remove : null
    }
  })
}

/**
 * Removals planned against `base`, re-anchored to the same rule lines of `later` (the file after its edits and
 * additions): duplicates are counted again there, so an edited twin cannot send a removal to the other one.
 */
export function reanchoredRuleRemovals(
  base: string,
  later: string,
  removals: RuleLinesEdit
): RuleLinesEdit {
  const lines = (text: string) => readRuleLines(splitFrontmatter(text)?.body ?? '')
  const was = lines(base)
  const now = lines(later)
  return {
    append: [],
    changes: removals.changes.flatMap((change) => {
      const at = was.findIndex((line) => line.raw === change.from && line.nth === change.nth)
      const target = at === -1 ? undefined : now[at]
      return target ? [{ from: target.raw, nth: target.nth, text: null }] : []
    })
  }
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
  const base = draftFromWorkspaceConfig(parsed.config, {
    docLinks: parsed.docLinks,
    rules: [],
    alwaysLines: parsed.alwaysLines
  })
  const decisions = savedRuleDecisions({
    alwaysLines: parsed.alwaysLines,
    docLinks: parsed.docLinks,
    ruleFiles
  })
  const signed = new Set(decisions.flatMap((row) => (row.saved?.file ? [row.saved.file] : [])))
  return {
    draft: { ...base, rules: { ...base.rules, decisions } },
    ruleSignatures: Object.fromEntries(
      ruleFiles
        .filter((rule) => signed.has(rule.file))
        .map((rule) => [foldWorkspacePath(rule.file), getDiskBaselineSignature(rule.text)])
    )
  }
}
