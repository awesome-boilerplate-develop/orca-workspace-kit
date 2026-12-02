import { createCodeFenceTracker } from './markdown-code-fence'
import { splitFrontmatter } from './markdown-frontmatter-split'

export type MarkedBlockSyntax = 'html-comment' | 'hash-comment'

export type MarkedBlockSpec = {
  syntax: MarkedBlockSyntax
  /** Text after `begin — `; only blocks with this exact label are Orca's to update. */
  label: string
  lines: readonly string[]
  /** Where a missing block goes; `top` means after any YAML frontmatter. */
  placement: 'top' | 'bottom'
}

export type MarkedBlockError = 'unterminated-block' | 'duplicate-block' | 'marker-in-content'

export type MarkedBlockUpsertResult =
  | { ok: true; text: string; changed: boolean; inserted: boolean }
  | { ok: false; error: MarkedBlockError }

export type MarkedBlockReadResult =
  | { ok: true; lines: string[] | null }
  | { ok: false; error: Exclude<MarkedBlockError, 'marker-in-content'> }

export type LineEnding = '\n' | '\r\n'

const BOM = '﻿'
const MARKER_RE: Record<MarkedBlockSyntax, { begin: RegExp; end: RegExp }> = {
  'html-comment': {
    begin: /^[ \t]*<!--[ \t]*orca-workspace:begin(?:[ \t]+—[ \t]+(.*?))?[ \t]*-->[ \t]*$/,
    end: /^[ \t]*<!--[ \t]*orca-workspace:end[ \t]*-->[ \t]*$/
  },
  'hash-comment': {
    begin: /^[ \t]*#[ \t]*orca-workspace:begin(?:[ \t]+—[ \t]+(.*?))?[ \t]*$/,
    end: /^[ \t]*#[ \t]*orca-workspace:end[ \t]*$/
  }
}

/** The file's own line ending, taken from its first line break; LF for new or single-line files. */
export function detectLineEnding(text: string): LineEnding {
  const index = text.indexOf('\n')
  return index > 0 && text[index - 1] === '\r' ? '\r\n' : '\n'
}

type MarkedBlockLocation = {
  label: string
  /** Begin marker line start. */
  start: number
  /** First byte after the begin marker's line break. */
  innerStart: number
  /** End marker line start. */
  innerEnd: number
  /** End marker line end, before its line break. */
  end: number
}

function scanBlocks(text: string, syntax: MarkedBlockSyntax): MarkedBlockLocation[] | null {
  const { begin, end } = MARKER_RE[syntax]
  const inFence = syntax === 'html-comment' ? createCodeFenceTracker() : () => false
  const blocks: MarkedBlockLocation[] = []
  let open: { label: string; start: number; innerStart: number } | null = null
  let start = text.startsWith(BOM) ? 1 : 0
  while (start <= text.length) {
    const newline = text.indexOf('\n', start)
    const next = newline === -1 ? text.length + 1 : newline + 1
    const lineEnd =
      newline === -1
        ? text.length
        : newline - (newline > start && text[newline - 1] === '\r' ? 1 : 0)
    const line = text.slice(start, lineEnd)
    if (open) {
      if (end.test(line)) {
        blocks.push({ ...open, innerEnd: start, end: lineEnd })
        open = null
      } else if (begin.test(line)) {
        return null
      }
    } else if (!inFence(line)) {
      const match = begin.exec(line)
      if (match) {
        open = { label: match[1] ?? '', start, innerStart: Math.min(next, text.length) }
      }
    }
    start = next
  }
  return open ? null : blocks
}

type LabelledBlocks =
  | { ok: true; first: MarkedBlockLocation | null; extras: MarkedBlockLocation[] }
  | { ok: false; error: 'unterminated-block' | 'duplicate-block' }

function findLabelledBlocks(
  text: string,
  syntax: MarkedBlockSyntax,
  label: string
): LabelledBlocks {
  const blocks = scanBlocks(text, syntax)
  if (!blocks) {
    return { ok: false, error: 'unterminated-block' }
  }
  const [first, ...extras] = blocks.filter((block) => block.label === label)
  if (!first) {
    return { ok: true, first: null, extras: [] }
  }
  // A byte-identical copy is a merge artifact; anything else may be the member's own text.
  const firstText = text.slice(first.start, first.end)
  if (extras.some((block) => text.slice(block.start, block.end) !== firstText)) {
    return { ok: false, error: 'duplicate-block' }
  }
  return { ok: true, first, extras }
}

/** Where the labelled block's lines sit (`innerStart` to `innerEnd`), null when the file has none. */
export function locateMarkedBlock(
  text: string,
  syntax: MarkedBlockSyntax,
  label: string
): { ok: true; innerStart: number; innerEnd: number } | { ok: true; none: true } | { ok: false } {
  const found = findLabelledBlocks(text, syntax, label)
  if (!found.ok) {
    return { ok: false }
  }
  return found.first
    ? { ok: true, innerStart: found.first.innerStart, innerEnd: found.first.innerEnd }
    : { ok: true, none: true }
}

export function readMarkedBlock(
  text: string,
  syntax: MarkedBlockSyntax,
  label: string
): MarkedBlockReadResult {
  const found = findLabelledBlocks(text, syntax, label)
  if (!found.ok) {
    return found
  }
  if (!found.first) {
    return { ok: true, lines: null }
  }
  const inner = text.slice(found.first.innerStart, found.first.innerEnd)
  return { ok: true, lines: inner === '' ? [] : inner.replace(/\r?\n$/, '').split(/\r?\n/) }
}

/** Insert or update the block; only the lines between the markers change. */
export function upsertMarkedBlock(
  text: string | null,
  spec: MarkedBlockSpec,
  eol: LineEnding = detectLineEnding(text ?? '')
): MarkedBlockUpsertResult {
  const lines = spec.lines.flatMap((line) => line.split(/\r?\n/))
  const { begin, end } = MARKER_RE[spec.syntax]
  if (lines.some((line) => begin.test(line) || end.test(line))) {
    return { ok: false, error: 'marker-in-content' }
  }
  const source = text ?? ''
  const found = findLabelledBlocks(source, spec.syntax, spec.label)
  if (!found.ok) {
    return found
  }
  let next: string
  if (found.first) {
    const inner = lines.map((line) => line + eol).join('')
    next = source.slice(0, found.first.innerStart) + inner
    let cursor = found.first.innerEnd
    for (const extra of found.extras) {
      next += source.slice(cursor, extra.start)
      cursor = extra.end + (/^\r?\n/.exec(source.slice(extra.end))?.[0].length ?? 0)
    }
    next += source.slice(cursor)
  } else {
    const block = [beginLine(spec), ...lines, endLine(spec.syntax)].join(eol)
    next = insertBlock(source, block, spec.placement, eol)
  }
  return {
    ok: true,
    text: next,
    changed: text === null || next !== source,
    inserted: found.first === null
  }
}

function beginLine(spec: MarkedBlockSpec): string {
  return spec.syntax === 'html-comment'
    ? `<!-- orca-workspace:begin — ${spec.label} -->`
    : `# orca-workspace:begin — ${spec.label}`
}

function endLine(syntax: MarkedBlockSyntax): string {
  return syntax === 'html-comment' ? '<!-- orca-workspace:end -->' : '# orca-workspace:end'
}

function insertBlock(
  source: string,
  block: string,
  placement: MarkedBlockSpec['placement'],
  eol: LineEnding
): string {
  const bom = source.startsWith(BOM) ? BOM : ''
  if (placement === 'top') {
    const frontmatter = splitFrontmatter(source.slice(bom.length))
    const head = frontmatter ? frontmatter.opening + frontmatter.yaml + frontmatter.closing : ''
    const rest = frontmatter ? frontmatter.body : source.slice(bom.length)
    const leading = /^(?:\r?\n)*/.exec(rest)?.[0] ?? ''
    const after = rest.slice(leading.length)
    const gap = leading || (frontmatter ? eol : '')
    return `${bom}${head}${gap}${block}${eol}${after === '' ? '' : eol + after}`
  }
  if (source === bom) {
    return `${source}${block}${eol}`
  }
  const terminated = source.endsWith('\n') ? source : `${source}${eol}`
  const separator = /(?:^|\n)\s*\n$/.test(terminated) ? '' : eol
  return `${terminated}${separator}${block}${eol}`
}
