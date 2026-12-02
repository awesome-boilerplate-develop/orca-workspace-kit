import { createCodeFenceTracker } from './markdown-code-fence'
import type { MarkedBlockWording } from './marked-block-wording'
import { LEGACY_MARKER_KEY, MARKER_KEY } from './marked-block-wording'
import { splitFrontmatter } from './markdown-frontmatter-split'

export type MarkedBlockSyntax = 'html-comment' | 'hash-comment'

export type MarkedBlockSpec = MarkedBlockWording & {
  syntax: MarkedBlockSyntax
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
const KEY = `(${MARKER_KEY}|${LEGACY_MARKER_KEY})`
const LABEL = '(?:[ \\t]+—[ \\t]+(.*?))?'
const MARKER_RE: Record<MarkedBlockSyntax, { begin: RegExp; end: RegExp }> = {
  'html-comment': {
    begin: new RegExp(`^[ \\t]*<!--[ \\t]*${KEY}:begin${LABEL}[ \\t]*-->[ \\t]*$`),
    end: new RegExp(`^[ \\t]*<!--[ \\t]*${KEY}:end${LABEL}[ \\t]*-->[ \\t]*$`)
  },
  'hash-comment': {
    begin: new RegExp(`^[ \\t]*#[ \\t]*${KEY}:begin${LABEL}[ \\t]*$`),
    end: new RegExp(`^[ \\t]*#[ \\t]*${KEY}:end${LABEL}[ \\t]*$`)
  }
}

/** The file's own line ending, taken from its first line break; LF for new or single-line files. */
export function detectLineEnding(text: string): LineEnding {
  const index = text.indexOf('\n')
  return index > 0 && text[index - 1] === '\r' ? '\r\n' : '\n'
}

type MarkedBlockLocation = {
  label: string
  /** Whether the begin marker carries the pre-Aurox key. */
  legacy: boolean
  /** Begin marker line start. */
  start: number
  /** Begin marker line end, before its line break. */
  beginEnd: number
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
  let open: Pick<
    MarkedBlockLocation,
    'label' | 'legacy' | 'start' | 'beginEnd' | 'innerStart'
  > | null = null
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
        open = {
          label: match[2] ?? '',
          legacy: match[1] === LEGACY_MARKER_KEY,
          start,
          beginEnd: lineEnd,
          innerStart: Math.min(next, text.length)
        }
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
  wording: MarkedBlockWording
): LabelledBlocks {
  const blocks = scanBlocks(text, syntax)
  if (!blocks) {
    return { ok: false, error: 'unterminated-block' }
  }
  const [first, ...extras] = blocks.filter(
    (block) => block.label === (block.legacy ? wording.legacyLabel : wording.label)
  )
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

export type LocatedMarkedBlock =
  | {
      ok: true
      innerStart: number
      innerEnd: number
      /** The two marker lines' ranges when they are in the legacy form, which the next write replaces. */
      legacyMarkers: {
        begin: { start: number; end: number }
        end: { start: number; end: number }
      } | null
    }
  | { ok: true; none: true }
  | { ok: false }

/** Where the labelled block's lines sit (`innerStart` to `innerEnd`), `none` when the file has none. */
export function locateMarkedBlock(
  text: string,
  syntax: MarkedBlockSyntax,
  wording: MarkedBlockWording
): LocatedMarkedBlock {
  const found = findLabelledBlocks(text, syntax, wording)
  if (!found.ok) {
    return { ok: false }
  }
  const { first } = found
  return first
    ? {
        ok: true,
        innerStart: first.innerStart,
        innerEnd: first.innerEnd,
        legacyMarkers: first.legacy
          ? {
              begin: { start: first.start, end: first.beginEnd },
              end: { start: first.innerEnd, end: first.end }
            }
          : null
      }
    : { ok: true, none: true }
}

export function readMarkedBlock(
  text: string,
  syntax: MarkedBlockSyntax,
  wording: MarkedBlockWording
): MarkedBlockReadResult {
  const found = findLabelledBlocks(text, syntax, wording)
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
  const found = findLabelledBlocks(source, spec.syntax, spec)
  if (!found.ok) {
    return found
  }
  let next: string
  if (found.first) {
    // A legacy block's markers are rewritten only along with a real change, so a no-op stays a no-op.
    const kept = replaceBlock(source, found.first, found.extras, lines, eol, null)
    next =
      found.first.legacy && kept !== source
        ? replaceBlock(source, found.first, found.extras, lines, eol, spec)
        : kept
  } else {
    const block = [beginLine(spec), ...lines, endLine(spec)].join(eol)
    next = insertBlock(source, block, spec.placement, eol)
  }
  return {
    ok: true,
    text: next,
    changed: text === null || next !== source,
    inserted: found.first === null
  }
}

/** The source with the block's lines replaced and identical copies dropped; `markers` rewrites both marker lines. */
function replaceBlock(
  source: string,
  first: MarkedBlockLocation,
  extras: readonly MarkedBlockLocation[],
  lines: readonly string[],
  eol: LineEnding,
  markers: MarkedBlockSpec | null
): string {
  const beginMarker = markers ? beginLine(markers) : source.slice(first.start, first.beginEnd)
  const endMarker = markers ? endLine(markers) : source.slice(first.innerEnd, first.end)
  let next =
    source.slice(0, first.start) +
    beginMarker +
    source.slice(first.beginEnd, first.innerStart) +
    lines.map((line) => line + eol).join('') +
    endMarker
  let cursor = first.end
  for (const extra of extras) {
    next += source.slice(cursor, extra.start)
    cursor = extra.end + (/^\r?\n/.exec(source.slice(extra.end))?.[0].length ?? 0)
  }
  return next + source.slice(cursor)
}

/** Whether a whole line is a begin or end marker of either syntax, in the Aurox or the legacy key. */
export function markerLineKind(line: string): 'begin' | 'end' | null {
  for (const { begin, end } of Object.values(MARKER_RE)) {
    if (begin.test(line)) {
      return 'begin'
    }
    if (end.test(line)) {
      return 'end'
    }
  }
  return null
}

export function markerLines(spec: MarkedBlockSpec): { begin: string; end: string } {
  return { begin: beginLine(spec), end: endLine(spec) }
}

function beginLine(spec: MarkedBlockSpec): string {
  return spec.syntax === 'html-comment'
    ? `<!-- ${MARKER_KEY}:begin — ${spec.label} -->`
    : `# ${MARKER_KEY}:begin — ${spec.label}`
}

function endLine(spec: MarkedBlockSpec): string {
  const label = spec.endLabel ? ` — ${spec.endLabel}` : ''
  return spec.syntax === 'html-comment'
    ? `<!-- ${MARKER_KEY}:end${label} -->`
    : `# ${MARKER_KEY}:end${label}`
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
