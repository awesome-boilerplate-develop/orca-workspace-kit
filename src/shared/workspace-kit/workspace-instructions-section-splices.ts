// The splices that add lines to or replace whole parts of the instructions' generated block: bullets added to Every task
// and Docs, the Repositories and Rules sections, and the Team knowledge line. A part the member changed is refused.
import { isDeepEqual } from '../workflow/canonical-deep-equal'
import type { MarkdownLine } from './markdown-line-scan'
import type { FileSplice } from './workspace-file-splices'
import type { LocatedBlock, SectionKind } from './workspace-instructions-blocks'
import { TEAM_LINE_RE } from './workspace-instructions-blocks'
import { ALWAYS_HEADING, DOCS_HEADING, PERSONAL_DOCS_LINE } from './workspace-instructions-body'

export const trimBlank = (lines: readonly string[]): string[] => {
  let end = lines.length
  while (end > 0 && lines[end - 1].trim() === '') {
    end -= 1
  }
  return lines.slice(0, end)
}

export const sameLines = (a: readonly string[], b: readonly string[]): boolean =>
  isDeepEqual(trimBlank(a), trimBlank(b))

const lastFilled = (lines: readonly MarkdownLine[]): MarkdownLine | undefined =>
  lines.toReversed().find((line) => line.text.trim() !== '')

/** Where a section Aurox generates goes when the file has none: before the first of `later`, else at the block's end. */
export function insertionOffset(block: LocatedBlock, later: readonly SectionKind[]): number {
  return block.sections.find((section) => later.includes(section.kind))?.start ?? block.innerEnd
}

export function insertSplice(
  block: LocatedBlock,
  at: number,
  lines: readonly string[],
  eol: string
): FileSplice {
  const before = block.lines.find((line) => line.next === at)
  const lead = before && before.text.trim() !== '' ? eol : ''
  return { start: at, end: at, was: '', text: lead + lines.map((line) => line + eol).join('') }
}

/** Bullet lines added to a section: after its last text, or in a new section when the file has none. */
export function addBullets(
  text: string,
  block: LocatedBlock,
  kind: 'always' | 'docs',
  bullets: readonly string[],
  eol: string
): FileSplice | { reason: string } {
  const sections = block.sections.filter((section) => section.kind === kind)
  const section = sections.at(-1)
  if (!section?.heading) {
    const heading = kind === 'always' ? ALWAYS_HEADING : DOCS_HEADING
    const later: SectionKind[] = kind === 'always' ? ['repositories', 'rules', 'docs'] : []
    return insertSplice(block, insertionOffset(block, later), [heading, '', ...bullets, ''], eol)
  }
  const filled = lastFilled(section.lines)
  if (filled) {
    const lead = text[filled.next - 1] === '\n' ? '' : eol
    return {
      start: filled.next,
      end: filled.next,
      was: '',
      text: lead + bullets.map((line) => line + eol).join('')
    }
  }
  const [firstLine] = section.lines
  const body = bullets.map((line) => line + eol).join('')
  if (firstLine) {
    return { start: firstLine.next, end: firstLine.next, was: '', text: body + eol }
  }
  return { start: section.heading.next, end: section.heading.next, was: '', text: eol + body + eol }
}

/** The generated section `kind` brought from what Aurox rendered (`was`) to `now`, refused if the file differs. */
export function sectionSplice(
  block: LocatedBlock,
  kind: 'repositories' | 'skills' | 'rules',
  was: readonly string[],
  now: readonly string[],
  eol: string,
  text: string
): FileSplice | null | { reason: string } {
  if (sameLines(was, now)) {
    return null
  }
  const sections = block.sections.filter((section) => section.kind === kind)
  const wasLines = trimBlank(was)
  const nowLines = trimBlank(now)
  if (wasLines.length === 0) {
    if (sections.length > 0) {
      return { reason: `a ${kind} section Aurox did not write` }
    }
    return insertSplice(
      block,
      insertionOffset(
        block,
        kind === 'rules'
          ? ['docs']
          : kind === 'skills'
            ? ['rules', 'docs']
            : ['skills', 'rules', 'docs']
      ),
      [...nowLines, ''],
      eol
    )
  }
  const [section, ...extra] = sections
  const last = section?.heading ? lastFilled([section.heading, ...section.lines]) : undefined
  if (
    !section?.heading ||
    extra.length > 0 ||
    !last ||
    !isDeepEqual(
      [section.heading, ...section.lines]
        .filter((line) => line.start <= last.start)
        .map((line) => line.text),
      wasLines
    )
  ) {
    return { reason: `the ${kind} section no longer reads as Aurox wrote it` }
  }
  if (nowLines.length === 0) {
    return {
      start: section.start,
      end: section.end,
      was: text.slice(section.start, section.end),
      text: ''
    }
  }
  return {
    start: section.heading.start,
    end: last.end,
    was: text.slice(section.heading.start, last.end),
    text: nowLines.join(eol)
  }
}

export function teamSplice(
  block: LocatedBlock,
  was: string | null,
  now: string | null,
  eol: string,
  text: string
): FileSplice | null | { reason: string } {
  if (was === now) {
    return null
  }
  const lines = block.lines.filter((line) => line.live && TEAM_LINE_RE.test(line.text))
  if (was !== null) {
    const [line, ...extra] = lines
    if (!line || extra.length > 0 || line.text !== was) {
      return { reason: 'the Team knowledge line no longer reads as Aurox wrote it' }
    }
    if (now !== null) {
      return { start: line.start, end: line.end, was: line.text, text: now }
    }
    const after = block.lines.find((candidate) => candidate.start === line.next)
    const end = after && after.text.trim() === '' ? after.next : line.next
    return { start: line.start, end, was: text.slice(line.start, end), text: '' }
  }
  const personal = block.lines.filter((line) => line.live && line.text === PERSONAL_DOCS_LINE)
  const gap =
    personal.length === 1 ? block.lines.find((line) => line.start === personal[0].next) : undefined
  if (lines.length > 0 || !gap || gap.text.trim() !== '' || now === null) {
    return { reason: 'there is no place Aurox wrote for the Team knowledge line' }
  }
  return { start: gap.next, end: gap.next, was: '', text: now + eol + eol }
}
