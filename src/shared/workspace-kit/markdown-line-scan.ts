import { createCodeFenceTracker } from './markdown-code-fence'

export type MarkdownLine = {
  /** Offset of the line's first character. */
  start: number
  /** Offset of its line break (or of the end of the text). */
  end: number
  /** Offset of the next line's start. */
  next: number
  text: string
  /** Outside code fences, HTML comments and raw HTML blocks: the line's Markdown structure is real. */
  live: boolean
}

export type MarkdownLineScan = {
  lines: MarkdownLine[]
  /** The range ends inside a code fence, an HTML comment or a raw HTML block, so a line appended there would not read. */
  open: boolean
}

/** Whether a line that starts in comment state `open` ends inside an HTML comment (`<!-- … -->` may repeat). */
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

const BLOCK_TAGS =
  'address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul'
const ATTRIBUTE = String.raw`\s+[A-Za-z_:][\w:.-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>\x60]+))?`
const COMPLETE_TAG = String.raw`<[A-Za-z][A-Za-z0-9-]*(?:${ATTRIBUTE})*\s*/?>|</[A-Za-z][A-Za-z0-9-]*\s*>`

/** CommonMark HTML blocks; `end` null: the block runs to the next blank line. `plain`: cannot interrupt a paragraph. */
const HTML_BLOCKS: { start: RegExp; end: RegExp | null; plain?: boolean }[] = [
  {
    start: /^ {0,3}<(?:script|pre|style|textarea)(?:\s|>|$)/i,
    end: /<\/(?:script|pre|style|textarea)>/i
  },
  { start: /^ {0,3}<\?/, end: /\?>/ },
  { start: /^ {0,3}<!\[CDATA\[/, end: /\]\]>/ },
  { start: /^ {0,3}<![A-Za-z]/, end: />/ },
  { start: new RegExp(String.raw`^ {0,3}</?(?:${BLOCK_TAGS})(?:\s|/?>|$)`, 'i'), end: null },
  { start: new RegExp(String.raw`^ {0,3}(?:${COMPLETE_TAG})\s*$`), end: null, plain: true }
]

type HtmlBlock = { end: RegExp | null }

function htmlBlockStart(line: string, afterBlank: boolean): HtmlBlock | null {
  const block = HTML_BLOCKS.find(({ start, plain }) => start.test(line) && (!plain || afterBlank))
  return block ? { end: block.end } : null
}

/** The lines of `text[from, to)` with their exact offsets and whether each is live Markdown. */
export function scanMarkdownLines(text: string, from = 0, to = text.length): MarkdownLineScan {
  const lines: MarkdownLine[] = []
  const inFence = createCodeFenceTracker()
  let comment = false
  let html: HtmlBlock | null = null
  let afterBlank = true
  let start = from
  while (start < to) {
    const newline = text.indexOf('\n', start)
    const hasBreak = newline !== -1 && newline < to
    const next = hasBreak ? newline + 1 : to
    const breakAt = hasBreak ? newline : to
    const end = hasBreak && breakAt > start && text[breakAt - 1] === '\r' ? breakAt - 1 : breakAt
    const line = text.slice(start, end)
    let live = false
    const blank = line.trim() === ''
    if (comment) {
      comment = endsInComment(line, true)
    } else if (html) {
      html = (html.end ? html.end.test(line) : blank) ? null : html
    } else if (!inFence(line)) {
      html = htmlBlockStart(line, afterBlank)
      if (html) {
        html = html.end?.test(line) ? null : html
      } else {
        comment = endsInComment(line, false)
        live = !comment
      }
    }
    afterBlank = blank
    lines.push({ start, end, next, text: line, live })
    start = next
  }
  return { lines, open: comment || html !== null || inFence.isOpen() }
}
