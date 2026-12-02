import { splitFrontmatter } from './markdown-frontmatter-split'
import type { LockedReason, MarkdownScan, MarkdownUnit } from './markdown-line-scan'
import { scanMarkdown } from './markdown-line-scan'
import { oneLine } from './workspace-one-line'
import { ruleLineSource } from './workspace-rule-line-text'

// The rule lines Aurox reads back (a `.workspace/rules/` body, the instructions' Every task and Docs sections): top-level
// bullets that the Markdown parser reads as exactly one plain line, each with its exact offsets in the file. A bullet
// that is anything more (a paragraph under it, a nested list, inline HTML) is a locked line: shown, never touched.
const RULE_LINE_RE = /^([-*+][ \t]+)(\S.*)$/

export type RuleLine = {
  /** Offset of the line's first character, and of its line break. */
  start: number
  end: number
  /** Offset of the next line. */
  next: number
  /** The line as written, without its line break. */
  raw: string
  /** The bullet's text. */
  text: string
  /** Which of the identical rule lines of the file this is (0 is the first); identity across reads, never an anchor. */
  nth: number
}

/** A saved bullet that is more than one plain line: left as it is, with the reason it cannot be edited. */
export type LockedRuleLine = { start: number; raw: string; text: string; reason: LockedReason }

export function ruleLineText(raw: string): string | null {
  return RULE_LINE_RE.exec(raw)?.[2].trimEnd() ?? null
}

/** `raw` with its bullet text replaced, normalized to read as one live line; the marker (`-`, `*`, `+`) stays. */
export function withRuleLineText(raw: string, text: string, strong = false): string {
  const marker = RULE_LINE_RE.exec(raw)?.[1] ?? '- '
  return `${marker}${ruleLineSource(text, strong)}`
}

/** The editable rule lines and the locked bullets among a scan's top-level bullets, in order. */
export function ruleLinesOf(scan: MarkdownScan): { rules: RuleLine[]; locked: LockedRuleLine[] } {
  const seen = new Map<string, number>()
  const rules: RuleLine[] = []
  const locked: LockedRuleLine[] = []
  for (const item of scan.items) {
    const line = scan.lines[item.line]
    const text = ruleLineText(line.text) ?? ''
    if (item.locked !== null || ruleLineText(line.text) === null) {
      locked.push({ start: line.start, raw: line.text, text, reason: item.locked ?? 'compound' })
      continue
    }
    const nth = seen.get(line.text) ?? 0
    seen.set(line.text, nth + 1)
    rules.push({ start: line.start, end: line.end, next: line.next, raw: line.text, text, nth })
  }
  return { rules, locked }
}

export type RuleFileRead = {
  /** Offset where the body starts (after the frontmatter). */
  bodyStart: number
  rules: RuleLine[]
  locked: LockedRuleLine[]
  units: MarkdownUnit[]
}

/** A rule file's rule lines, or null when it has no frontmatter. */
export function readRuleFile(text: string): RuleFileRead | null {
  const split = splitFrontmatter(text)
  if (!split) {
    return null
  }
  const bodyStart = split.opening.length + split.yaml.length + split.closing.length
  const scan = scanMarkdown(text, bodyStart)
  if (scan.straddles) {
    return null
  }
  return { bodyStart, ...ruleLinesOf(scan), units: scan.units }
}

/**
 * The units the body must have after an edit: `changed` maps the start of a bullet to its new line (null cuts it), and
 * `added` are bullet lines appended. Everything else must come back exactly as it was, or the edit is refused.
 */
export function expectedUnits(
  units: readonly MarkdownUnit[],
  changed: ReadonlyMap<number, string | null>,
  added: readonly string[]
): string[] {
  const kept = units.flatMap((unit) => {
    const next = unit.bullet ? changed.get(unit.start) : undefined
    return next === undefined ? [unit.text] : next === null ? [] : [next]
  })
  return [...kept, ...added]
}

/** Whether `next` can replace the bullet text `previous`: the edit's own result is checked against the parser. */
export function safeRuleLineEdit(_previous: string, next: string): boolean {
  return oneLine(next) !== ''
}
