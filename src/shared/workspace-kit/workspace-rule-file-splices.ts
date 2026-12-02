import { detectLineEnding } from './marked-block'
import type { FileSplice } from './workspace-file-splices'
import { applyFileSplices, rebaseFileSplices } from './workspace-file-splices'
import { isOwnedEmptyRuleFile } from './workspace-rule-file'
import type { LiveRuleRequirement } from './workspace-live-rule-requirement'
import { normalizeBulletLine } from './workspace-rule-line-text'
import {
  expectedUnits,
  readRuleFile,
  ruleLineText,
  safeRuleLineEdit,
  withRuleLineText,
  type RuleLine
} from './workspace-rule-lines'

/** A saved rule line as read: its exact range and text, and what to do with it (`text: null` removes it). */
export type RuleLineChange = {
  start: number
  end: number
  was: string
  text: string | null
  /** Where a removed line's rule went (a move): the removal runs only while that place still holds it. */
  movedTo?: LiveRuleRequirement
}

export type RuleFileEditPlan =
  | {
      ok: true
      /** Edits and added lines, planned against the file as read. */
      add: FileSplice[]
      /** Removals, moved to the file as `add` leaves it. */
      remove: FileSplice[]
      /** The removals leave only Aurox's own frontmatter: the file goes away. */
      deletes: boolean
    }
  | { ok: false; reason: string }

const refuse = (reason: string): { ok: false; reason: string } => ({ ok: false, reason })

/**
 * Splices for a rule file from exact line ranges: edited lines replaced in place, removed lines cut with their line
 * break, added lines at the end unless a surviving line has their text. The result is read again and must hold exactly
 * the planned rule lines; anything else is refused, never written.
 */
export function planRuleFileEdit(
  existing: string,
  changes: readonly RuleLineChange[],
  append: readonly string[]
): RuleFileEditPlan {
  const plan = planWith(existing, changes, append, false)
  // The file's own content can change how a lighter form reads: the strongest form of Aurox's lines is tried too.
  return plan.ok ? plan : (firstOk(planWith(existing, changes, append, true)) ?? plan)
}

const firstOk = (plan: RuleFileEditPlan): RuleFileEditPlan | null => (plan.ok ? plan : null)

function planWith(
  existing: string,
  changes: readonly RuleLineChange[],
  append: readonly string[],
  strong: boolean
): RuleFileEditPlan {
  // Nothing to write: the file's readability is not asked.
  if (changes.length === 0 && append.length === 0) {
    return { ok: true, add: [], remove: [], deletes: false }
  }
  const read = readRuleFile(existing)
  if (!read) {
    return refuse('no frontmatter')
  }
  const byRange = new Map<string, RuleLine>(
    read.rules.map((rule) => [`${rule.start}:${rule.end}`, rule])
  )
  const add: FileSplice[] = []
  const remove: FileSplice[] = []
  const changed = new Map<number, string | null>()
  const lineChanges = new Map<number, string | null>()
  for (const change of changes) {
    const line = byRange.get(`${change.start}:${change.end}`)
    if (!line || line.raw !== change.was || changed.has(line.start)) {
      return refuse('a saved line moved or changed')
    }
    if (change.text === null) {
      remove.push({
        start: line.start,
        end: line.next,
        was: existing.slice(line.start, line.next),
        text: ''
      })
      changed.set(line.start, null)
      lineChanges.set(line.start, null)
      continue
    }
    if (!safeRuleLineEdit(line.text, change.text)) {
      return refuse('edited text would change how the file reads')
    }
    const raw = withRuleLineText(line.raw, change.text, strong)
    changed.set(line.start, ruleLineText(raw))
    lineChanges.set(line.start, raw)
    if (raw !== line.raw) {
      add.push({ start: line.start, end: line.end, was: line.raw, text: raw })
    }
  }
  const survivors = read.rules.flatMap((rule) => {
    const text = changed.has(rule.start) ? changed.get(rule.start) : rule.text
    return typeof text === 'string' ? [text] : []
  })
  const present = new Set(survivors)
  const added = [...new Set(append.map((line) => normalizeBulletLine(line.trim(), strong)))].filter(
    (line) => line !== '' && !present.has(ruleLineText(line) ?? line)
  )
  if (added.length > 0) {
    const eol = detectLineEnding(existing)
    const lead = existing.length > 0 && !existing.endsWith('\n') ? eol : ''
    add.push({
      start: existing.length,
      end: existing.length,
      was: '',
      text: lead + added.map((line) => line + eol).join('')
    })
  }
  const first = applyFileSplices(existing, add)
  const moved = first === null ? null : rebaseFileSplices(remove, add)
  const last = first === null || moved === null ? null : applyFileSplices(first, moved)
  const result = last === null ? null : readRuleFile(last)
  const expected = [...survivors, ...added.map((line) => ruleLineText(line) ?? line)]
  const units = expectedUnits(read.units, lineChanges, added)
  if (
    last === null ||
    moved === null ||
    !result ||
    result.rules.map((rule) => rule.text).join('\n') !== expected.join('\n') ||
    result.rules.length !== expected.length ||
    result.units.map((unit) => unit.text).join('\u0000') !== units.join('\u0000')
  ) {
    return refuse('the planned file does not read back as planned')
  }
  const deletes =
    remove.length > 0 && add.length === 0 && result.rules.length === 0 && isOwnedEmptyRuleFile(last)
  return { ok: true, add, remove: moved, deletes }
}
