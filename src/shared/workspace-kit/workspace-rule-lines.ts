import { parseDocument } from 'yaml'
import { detectLineEnding } from './marked-block'
import { createCodeFenceTracker } from './markdown-code-fence'
import { splitFrontmatter } from './markdown-frontmatter-split'
import { oneLine } from './workspace-instructions-body'

// The rule lines of a Markdown file Orca reads back (a `.workspace/rules/` body, the instructions' Every task
// section): top-level bullets outside code fences and HTML comments. Every other line is the member's and is never
// touched.
const RULE_LINE_RE = /^([-*+][ \t]+)(\S.*)$/

export type RuleLine = {
  /** The line as written, without its line break. */
  raw: string
  /** The bullet's text. */
  text: string
  /** Which of the identical rule lines in the file this is (0 is the first). */
  nth: number
}

export type RuleLineAnchor = { from: string; nth: number }

/** `text: null` removes the line; any other text replaces the bullet's text and keeps its marker. */
export type RuleLinesEdit = {
  changes: (RuleLineAnchor & { text: string | null })[]
  /** Bullet lines added at the end unless the file has them already. */
  append: string[]
}

export type RuleLinesEditResult =
  | {
      ok: true
      /** The whole file; `''` when `deleted`. */
      text: string
      changed: boolean
      /** The edit left no rule line, no other body text and nothing in the frontmatter but `when`. */
      deleted: boolean
    }
  /** `unterminated-markdown`: the file ends inside a code fence or HTML comment, so a line added there would not read. */
  | { ok: false; error: 'missing-frontmatter' | 'unterminated-markdown' }

export function ruleLineText(raw: string): string | null {
  return RULE_LINE_RE.exec(raw)?.[2].trimEnd() ?? null
}

/** `raw` with its bullet text replaced; the marker (`-`, `*`, `+`) stays. */
export function withRuleLineText(raw: string, text: string): string {
  const marker = RULE_LINE_RE.exec(raw)?.[1] ?? '- '
  return `${marker}${oneLine(text)}`
}

const lineBody = (line: string): string => line.replace(/\r?\n$/, '')

/** Whether a line that starts with `open` state ends inside an HTML comment (`<!-- … -->` may repeat on one line). */
function endsInComment(text: string, open: boolean): boolean {
  let inside = open
  let at = 0
  for (;;) {
    const next = text.indexOf(inside ? '-->' : '<!--', at)
    if (next === -1) {
      return inside
    }
    at = next + (inside ? 3 : 4)
    inside = !inside
  }
}

/** Which lines of `lines` are rule lines (not inside a fence or an HTML comment), by index. */
function ruleLineIndexes(lines: readonly string[]): number[] {
  const found: number[] = []
  const inFence = createCodeFenceTracker()
  let comment = false
  lines.forEach((line, index) => {
    const text = lineBody(line)
    if (comment) {
      comment = endsInComment(text, true)
      return
    }
    if (inFence(text)) {
      return
    }
    const opens = endsInComment(text, false)
    comment = opens
    if (!opens && RULE_LINE_RE.test(text)) {
      found.push(index)
    }
  })
  return found
}

/** The rule lines of a body, in order. */
export function readRuleLines(body: string): RuleLine[] {
  const lines = splitLines(body)
  const seen = new Map<string, number>()
  return ruleLineIndexes(lines).map((index) => {
    const raw = lineBody(lines[index])
    const nth = seen.get(raw) ?? 0
    seen.set(raw, nth + 1)
    return { raw, text: ruleLineText(raw) ?? raw, nth }
  })
}

function splitLines(text: string): string[] {
  return text.match(/[^\n]*\n|[^\n]+$/g) ?? []
}

// Any `#` that can start a YAML comment (line start or after whitespace) keeps the file: it may be the member's note.
const YAML_COMMENT_RE = /(^|[ \t])#/m

function onlyOwnsWhen(yaml: string): boolean {
  if (YAML_COMMENT_RE.test(yaml)) {
    return false
  }
  try {
    const doc = parseDocument(yaml)
    const value: unknown = doc.errors.length === 0 ? doc.toJS() : null
    return (
      value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).length === 1 &&
      'when' in value
    )
  } catch {
    return false
  }
}

/**
 * Applies `edit` to a rule file's rule lines. A change whose line is not there any more is skipped (a retry of a
 * write that landed finds nothing to do). The file goes away only when the edit removed lines and left nothing of the
 * member's behind.
 */
export function editWorkspaceRuleFileLines(
  existing: string,
  edit: RuleLinesEdit
): RuleLinesEditResult {
  const split = splitFrontmatter(existing)
  if (!split) {
    return { ok: false, error: 'missing-frontmatter' }
  }
  const lines = splitLines(split.body)
  const ruleIndexes = ruleLineIndexes(lines)
  const replacements = new Map<number, string | null>()
  for (const change of edit.changes) {
    const index = ruleIndexes.filter((at) => lineBody(lines[at]) === change.from)[change.nth]
    if (index !== undefined) {
      replacements.set(index, change.text)
    }
  }
  const eol = detectLineEnding(existing)
  let removed = false
  const kept: string[] = []
  lines.forEach((line, index) => {
    if (!replacements.has(index)) {
      kept.push(line)
      return
    }
    const text = replacements.get(index) ?? null
    if (text === null) {
      removed = true
      return
    }
    const terminator = /\r?\n$/.exec(line)?.[0] ?? ''
    kept.push(withRuleLineText(lineBody(line), text) + terminator)
  })
  const present = new Set(
    ruleLineIndexes(kept).map((index) => ruleLineText(lineBody(kept[index])) ?? '')
  )
  const added = [...new Set(edit.append.map((line) => line.trim()))].filter(
    (line) => line !== '' && !present.has(ruleLineText(line) ?? line)
  )
  if (added.length > 0) {
    const last = kept.at(-1)
    if (last !== undefined && !last.endsWith('\n')) {
      kept[kept.length - 1] = last + eol
    }
    kept.push(...added.map((line) => line + eol))
    // A tail inside an open fence or comment would swallow the new lines: refuse rather than write them unreadable.
    const readable = new Set(ruleLineIndexes(kept))
    const tail = kept.length - added.length
    if (added.some((_line, offset) => !readable.has(tail + offset))) {
      return { ok: false, error: 'unterminated-markdown' }
    }
  }
  const body = kept.join('')
  const head = split.opening + split.yaml + split.closing
  const text = head + body
  if (
    removed &&
    added.length === 0 &&
    body.trim() === '' &&
    onlyOwnsWhen(split.yaml) &&
    ruleIndexes.length > 0
  ) {
    return { ok: true, text: '', changed: true, deleted: true }
  }
  return { ok: true, text, changed: text !== existing, deleted: false }
}
