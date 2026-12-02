import { createCodeFenceTracker } from './markdown-code-fence'

export type MarkdownLine = {
  /** Offset of the line's first character. */
  start: number
  /** Offset of its line break (or of the end of the text). */
  end: number
  /** Offset of the next line's start. */
  next: number
  text: string
  /** Outside code fences and HTML comments: the line's Markdown structure is real. */
  live: boolean
}

export type MarkdownLineScan = {
  lines: MarkdownLine[]
  /** The range ends inside a code fence or an HTML comment, so a line appended there would not read. */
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

/** The lines of `text[from, to)` with their exact offsets and whether each is live Markdown. */
export function scanMarkdownLines(text: string, from = 0, to = text.length): MarkdownLineScan {
  const lines: MarkdownLine[] = []
  const inFence = createCodeFenceTracker()
  let comment = false
  let start = from
  while (start < to) {
    const newline = text.indexOf('\n', start)
    const hasBreak = newline !== -1 && newline < to
    const next = hasBreak ? newline + 1 : to
    const breakAt = hasBreak ? newline : to
    const end = hasBreak && breakAt > start && text[breakAt - 1] === '\r' ? breakAt - 1 : breakAt
    const line = text.slice(start, end)
    let live = false
    if (comment) {
      comment = endsInComment(line, true)
    } else if (!inFence(line)) {
      comment = endsInComment(line, false)
      live = !comment
    }
    lines.push({ start, end, next, text: line, live })
    start = next
  }
  return { lines, open: comment || inFence.isOpen() }
}
