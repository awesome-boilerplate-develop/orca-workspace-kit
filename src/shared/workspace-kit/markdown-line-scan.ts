import type { ListItem, Nodes, Parents, Root } from 'mdast'
import { markdownStructureParser } from './markdown-structure-plugins'

// What a saved Markdown range holds, read by the parser the Markdown preview uses (remark with the plugins that shape
// block structure, source positions), over the whole file so definitions, raw HTML and math outside the range count.
// Aurox edits only a top-level bullet that is exactly one plain line; everything else is left alone.

export type MarkdownLine = {
  /** Offset of the line's first character. */
  start: number
  /** Offset of its line break (or of the end of the text). */
  end: number
  /** Offset of the next line's start. */
  next: number
  text: string
  /** Outside code and HTML blocks: the line's Markdown structure is real. */
  live: boolean
}

export type LockedReason = 'multi-line' | 'compound' | 'inline-html' | 'task' | 'indented'

/** A top-level bullet of the range, with whether it is one plain line Aurox can edit or cut. */
export type BulletItem = {
  line: number
  /** Whole item source range: the editable ones are exactly one line. */
  start: number
  end: number
  locked: LockedReason | null
}

/** A top-level piece of the range as the parser sees it: its type and exact source, bullets one unit each. */
export type MarkdownUnit = {
  start: number
  end: number
  text: string
  bullet: boolean
  /** A bullet that is more than one plain line. */
  locked: boolean
}

/** A top-level block of the whole text, anywhere in it. */
export type TopLevelBlock = { type: string; start: number; end: number }

export type MarkdownScan = {
  blocks: TopLevelBlock[]
  /** A top-level block begins before the range or ends after it: the range is not a whole run of blocks. */
  straddles: boolean
  lines: MarkdownLine[]
  items: BulletItem[]
  units: MarkdownUnit[]
}

function splitLines(text: string, from: number, to: number): MarkdownLine[] {
  const lines: MarkdownLine[] = []
  let start = from
  while (start < to) {
    const newline = text.indexOf('\n', start)
    const hasBreak = newline !== -1 && newline < to
    const next = hasBreak ? newline + 1 : to
    const breakAt = hasBreak ? newline : to
    const end = hasBreak && breakAt > start && text[breakAt - 1] === '\r' ? breakAt - 1 : breakAt
    lines.push({ start, end, next, text: text.slice(start, end), live: true })
    start = next
  }
  return lines
}

const isParent = (node: Nodes): node is Parents => 'children' in node

const BLOCK_CONTAINERS = new Set(['root', 'listItem', 'blockquote', 'footnoteDefinition'])

/** Code, display math, and HTML that stands as a block (an `html` inside a paragraph is inline and stays with its line). */
function collectOpaque(node: Nodes, found: Nodes[]): void {
  if (!isParent(node)) {
    return
  }
  for (const child of node.children) {
    if (
      child.type === 'code' ||
      child.type === 'math' ||
      (child.type === 'html' && BLOCK_CONTAINERS.has(node.type))
    ) {
      found.push(child)
    } else {
      collectOpaque(child, found)
    }
  }
}

const UNOWNED_INLINE = new Set(['footnoteReference', 'linkReference', 'imageReference'])

// An open, close or self-closing element tag (CommonMark's grammar). It sits whole in its line and hides nothing: rules
// such as `bun run <script>` stay editable. Comments, instructions, declarations and CDATA can swallow neighbours.
const PLAIN_TAG_RE =
  /^<\/?[A-Za-z][A-Za-z0-9-]*(?:\s+[A-Za-z_:][\w:.-]*(?:\s*=\s*(?:[^\s"'=<>`]+|'[^']*'|"[^"]*"))?)*\s*\/?>$/

export const isPlainHtmlTag = (html: string): boolean => PLAIN_TAG_RE.test(html)

function hasUnownedInline(node: Nodes): boolean {
  if (node.type === 'html') {
    return !isPlainHtmlTag(node.value)
  }
  return UNOWNED_INLINE.has(node.type) || (isParent(node) && node.children.some(hasUnownedInline))
}

function lockedReason(
  item: ListItem,
  line: MarkdownLine,
  start: number,
  end: number
): LockedReason | null {
  const [only, ...rest] = item.children
  if (start !== line.start) {
    return 'indented'
  }
  if (item.checked !== null && item.checked !== undefined) {
    return 'task'
  }
  if (only?.type !== 'paragraph' || rest.length > 0) {
    return 'compound'
  }
  if (only.children.some(hasUnownedInline)) {
    return 'inline-html'
  }
  return end > line.end ? 'multi-line' : null
}

/** The parser's view of `text[from, to)` within the whole text: lines with live state, top-level bullets and units. */
export function scanMarkdown(text: string, from = 0, to = text.length): MarkdownScan {
  const lines = splitLines(text, from, to)
  // The parser drops a leading BOM and counts from after it: every position goes back to the original text.
  const bom = text.startsWith('\uFEFF') ? 1 : 0
  const tree: Root = markdownStructureParser.parse(text.slice(bom))
  const offset = (value: number | undefined): number => (value ?? 0) + bom
  const opaque: Nodes[] = []
  collectOpaque(tree, opaque)
  for (const node of opaque) {
    const start = offset(node.position?.start.offset)
    const end = offset(node.position?.end.offset)
    for (const line of lines) {
      if (line.start < end && line.next > start) {
        line.live = false
      }
    }
  }
  const lineAt = (position: number): number => {
    const found = lines.findIndex((line) => position >= line.start && position < line.next)
    return found === -1 ? lines.length - 1 : found
  }
  const items: BulletItem[] = []
  const units: MarkdownUnit[] = []
  let straddles = false
  const blocks: TopLevelBlock[] = []
  for (const child of tree.children) {
    const start = offset(child.position?.start.offset)
    const end = offset(child.position?.end.offset)
    blocks.push({ type: child.type, start, end })
    if (end <= from || start >= to) {
      continue
    }
    if (start < from || end > to) {
      straddles = true
      continue
    }
    if (child.type === 'list' && !child.ordered) {
      for (const item of child.children) {
        const itemStart = offset(item.position?.start.offset)
        const itemEnd = offset(item.position?.end.offset)
        const index = lineAt(itemStart)
        const locked = lockedReason(item, lines[index], itemStart, itemEnd)
        items.push({ line: index, start: itemStart, end: itemEnd, locked })
        units.push({
          start: itemStart,
          end: itemEnd,
          text: text.slice(itemStart, itemEnd),
          bullet: true,
          locked: locked !== null
        })
      }
      continue
    }
    units.push({
      start,
      end,
      text: `${child.type}:${text.slice(start, end)}`,
      bullet: false,
      locked: false
    })
  }
  return { straddles, blocks, lines, items, units }
}
