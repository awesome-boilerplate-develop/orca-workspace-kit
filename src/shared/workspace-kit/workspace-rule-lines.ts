import { splitFrontmatter } from './markdown-frontmatter-split'
import type { MarkdownLine } from './markdown-line-scan'
import { scanMarkdownLines } from './markdown-line-scan'
import { oneLine } from './workspace-instructions-body'

// The rule lines Aurox reads back (a `.workspace/rules/` body, the instructions' Every task and Docs sections):
// top-level bullets outside code fences and HTML comments, each with its exact offsets in the file. Every other line
// is the member's and is never touched.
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
  /** An indented line follows, even past blank lines (a nested bullet, a wrapped paragraph): taking the line out would orphan it. */
  continued: boolean
}

export function ruleLineText(raw: string): string | null {
  return RULE_LINE_RE.exec(raw)?.[2].trimEnd() ?? null
}

/** `raw` with its bullet text replaced; the marker (`-`, `*`, `+`) stays. */
export function withRuleLineText(raw: string, text: string): string {
  const marker = RULE_LINE_RE.exec(raw)?.[1] ?? '- '
  return `${marker}${oneLine(text)}`
}

/** The rule lines among scanned lines, in order. */
export function ruleLinesOf(lines: readonly MarkdownLine[]): RuleLine[] {
  const seen = new Map<string, number>()
  const found: RuleLine[] = []
  lines.forEach((line, index) => {
    const text = line.live ? ruleLineText(line.text) : null
    if (text === null) {
      return
    }
    const nth = seen.get(line.text) ?? 0
    seen.set(line.text, nth + 1)
    const after = lines.slice(index + 1).find((next) => next.text.trim() !== '')
    const continued = after !== undefined && /^[ \t]+\S/.test(after.text)
    found.push({
      start: line.start,
      end: line.end,
      next: line.next,
      raw: line.text,
      text,
      nth,
      continued
    })
  })
  return found
}

export type RuleFileRead = {
  /** Offset where the body starts (after the frontmatter). */
  bodyStart: number
  rules: RuleLine[]
  /** The file ends inside a code fence or HTML comment. */
  open: boolean
}

/** A rule file's rule lines, or null when it has no frontmatter. */
export function readRuleFile(text: string): RuleFileRead | null {
  const split = splitFrontmatter(text)
  if (!split) {
    return null
  }
  const bodyStart = split.opening.length + split.yaml.length + split.closing.length
  const scan = scanMarkdownLines(text, bodyStart)
  return { bodyStart, rules: ruleLinesOf(scan.lines), open: scan.open }
}

const INLINE_HTML_RE = new RegExp(
  String.raw`<!--|-->|<\?|<![A-Za-z]|<\/?[A-Za-z][A-Za-z0-9-]*(?:\s+[A-Za-z_:][\w:.-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>\x60]+))?)*\s*\/?>`
)

/** Whether a rule line carries an inline comment or HTML tag: Aurox does not own those, so it never cuts or rewrites the line. */
export function hasUnownedInline(raw: string): boolean {
  return INLINE_HTML_RE.test(raw)
}

const commentMarkers = (text: string): string => text.match(/<!--|-->/g)?.join('') ?? ''

/** Whether `next` can replace the bullet text `previous` without changing how the file's Markdown parses. */
export function safeRuleLineEdit(previous: string, next: string): boolean {
  return oneLine(next) !== '' && commentMarkers(next) === commentMarkers(previous)
}
