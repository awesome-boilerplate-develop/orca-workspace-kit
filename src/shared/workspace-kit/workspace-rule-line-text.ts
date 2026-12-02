import { scanMarkdown } from './markdown-line-scan'
import { oneLine } from './workspace-one-line'

// The text of a rule line Aurox writes (a new rule, an edit, a moved line). It is normalized here so it always reads back as
// one live bullet: plain tags and placeholders stay as typed, anything that would split the line, open a block or hide
// it is neutralized with the least visible change (a backslash escape renders as the character itself).

const ASCII_PUNCTUATION = /[!-/:-@[-`{-~]/g

/** Backslash-escapes an unescaped `match`: a run of backslashes before it decides whether it already is. */
function escapeUnescaped(value: string, pattern: RegExp): string {
  return value.replace(pattern, (whole, slashes: string, mark: string) =>
    slashes.length % 2 === 1 ? whole : `${slashes}\\${mark}`
  )
}

const escapeCommentStarts = (value: string): string => escapeUnescaped(value, /(\\*)(<)(?=[!?])/g)
const escapeBrackets = (value: string): string => escapeUnescaped(value, /(\\*)(\[)/g)

/** Escapes what would start another block after the bullet marker: a heading, quote, fence, list or rule line. */
function escapeStart(value: string): string {
  const ordered = /^(\d{1,9})([.)])/.exec(value)
  if (ordered) {
    return `${ordered[1]}\\${value.slice(ordered[1].length)}`
  }
  return /^[!-/:-@[-`{-~]/.test(value) ? `\\${value}` : value
}

/** The last resort: every punctuation mark escaped, which no Markdown construct can start from. */
function escapeEverything(value: string): string {
  return value.replace(ASCII_PUNCTUATION, '\\$&')
}

/** Whether `- text` is one live, editable bullet between two plain ones: no block, comment, task box or reference. */
function readsAsOneLiveLine(text: string): boolean {
  const scan = scanMarkdown(`- a\n- ${text}\n- b\n`)
  return (
    !scan.straddles &&
    scan.items.length === 3 &&
    scan.units.length === 3 &&
    scan.items.every((item) => item.locked === null) &&
    scan.lines.every((line) => line.live) &&
    scan.lines[1]?.text === `- ${text}`
  )
}

const MEMO_LIMIT = 500
const fitted = new Map<string, string>()

/**
 * `text` as one live rule line's text. Tried in order, the first that reads back wins: as typed, comment starts
 * escaped, a leading marker escaped, brackets escaped, then every punctuation mark escaped. `strong` skips straight to
 * the last: for a file whose own content changes how the lighter forms read.
 */
export function ruleLineSource(text: string, strong = false): string {
  const line = oneLine(text)
  if (line === '') {
    return ''
  }
  if (strong) {
    return escapeEverything(line)
  }
  const known = fitted.get(line)
  if (known !== undefined) {
    return known
  }
  const comments = escapeCommentStarts(line)
  const start = escapeStart(comments)
  const choice =
    [line, comments, start, escapeBrackets(start)].find(readsAsOneLiveLine) ??
    escapeEverything(line)
  if (fitted.size >= MEMO_LIMIT) {
    fitted.clear()
  }
  fitted.set(line, choice)
  return choice
}

const BULLET_LINE_RE = /^([-*+][ \t]+)(\S.*)$/

/** A line of Aurox's own content: a flush bullet gets its text normalized, anything else is left as it is. */
export function normalizeBulletLine(line: string, strong = false): string {
  const match = BULLET_LINE_RE.exec(line.trimEnd())
  return match ? `${match[1]}${ruleLineSource(match[2], strong)}` : line
}

/** Every flush bullet line of Aurox's own content normalized; its line breaks and other lines stay. */
export function normalizeBulletLines(content: string, strong = false): string {
  return content
    .split(/(\r?\n)/)
    .map((part) => normalizeBulletLine(part, strong))
    .join('')
}

/** One Every task or Docs line for a rule from the Rules table. */
export function ruleBulletLine(text: string): string {
  return `- ${ruleLineSource(text)}`
}
