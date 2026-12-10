// Where the parts of `.workspace/instructions.md`'s generated block sit: its sections by heading, and the saved rule
// lines of Every task and Docs with exact offsets. Only live Markdown counts (not code fences or HTML comments).
import { locateMarkedBlock } from './marked-block'
import type { MarkdownLine, MarkdownUnit, TopLevelBlock } from './markdown-line-scan'
import { scanMarkdown } from './markdown-line-scan'
import { splitFrontmatter } from './markdown-frontmatter-split'
import { GENERATED_BLOCK_WORDING } from './marked-block-wording'
import {
  ALWAYS_HEADING,
  CLONE_INTRO_LINE,
  DOCS_HEADING,
  LEGACY_ALWAYS_HEADING,
  REPOSITORIES_HEADING,
  renderLegacyRepositoryLines,
  renderRepositoryLines,
  RULES_HEADING,
  SKILLS_HEADING
} from './workspace-instructions-body'
import type { WorkspaceInstructionsConfig } from './workspace-instructions-config'
import type { LockedRuleLine, RuleLine } from './workspace-rule-lines'
import { ruleLinesOf } from './workspace-rule-lines'

type LineRange = { start: number; end: number; was: string }

export type SectionKind =
  | 'preamble'
  | 'always'
  | 'repositories'
  | 'skills'
  | 'rules'
  | 'docs'
  | 'other'

export type Section = {
  kind: SectionKind
  heading: MarkdownLine | null
  /** The heading's start (the block's start for the lines before any heading). */
  start: number
  /** The next heading's start, or the block's end. */
  end: number
  lines: MarkdownLine[]
}

export type LocatedBlock = {
  innerStart: number
  innerEnd: number
  /** The marker lines (offsets in the full text) when still in the legacy form; the next write replaces them. */
  legacyMarkers: { begin: LineRange; end: LineRange } | null
  lines: MarkdownLine[]
  sections: Section[]
  rules: RuleLine[]
  locked: LockedRuleLine[]
  units: MarkdownUnit[]
}

export const HEADING_RE = /^#{1,2}[ \t]/

/** The whole-workspace knowledge line; `Team docs:` is the wording of files saved before the rename. */
export const TEAM_LINE_RE = /^Team (?:knowledge|docs):/
const HEADING_KINDS = new Map<string, SectionKind>([
  [ALWAYS_HEADING, 'always'],
  [LEGACY_ALWAYS_HEADING, 'always'],
  [REPOSITORIES_HEADING, 'repositories'],
  [SKILLS_HEADING, 'skills'],
  [RULES_HEADING, 'rules'],
  [DOCS_HEADING, 'docs']
])

/** Whether the begin and end marker lines are each a whole top-level HTML block of the full document. */
function markersStandalone(
  text: string,
  blocks: readonly TopLevelBlock[],
  innerStart: number,
  innerEnd: number
): boolean {
  const lineEnd = (from: number): number => {
    const newline = text.indexOf('\n', from)
    const end = newline === -1 ? text.length : newline
    return end > from && text[end - 1] === '\r' ? end - 1 : end
  }
  const beginStart = text.lastIndexOf('\n', Math.max(innerStart - 2, 0)) + 1
  const marker = (start: number): boolean =>
    blocks.some(
      (block) => block.type === 'html' && block.start === start && block.end === lineEnd(start)
    )
  return marker(beginStart) && marker(innerEnd)
}

export function locateBlock(text: string): LocatedBlock | null {
  const split = splitFrontmatter(text)
  if (!split) {
    return null
  }
  const bodyStart = split.opening.length + split.yaml.length + split.closing.length
  const block = locateMarkedBlock(split.body, 'html-comment', GENERATED_BLOCK_WORDING)
  if (!block.ok || 'none' in block) {
    return null
  }
  const innerStart = bodyStart + block.innerStart
  const innerEnd = bodyStart + block.innerEnd
  const scan = scanMarkdown(text, innerStart, innerEnd)
  if (scan.straddles || !markersStandalone(text, scan.blocks, innerStart, innerEnd)) {
    return null
  }
  const sections: Section[] = []
  let current: Section = {
    kind: 'preamble',
    heading: null,
    start: innerStart,
    end: innerEnd,
    lines: []
  }
  for (const line of scan.lines) {
    if (line.live && HEADING_RE.test(line.text)) {
      current.end = line.start
      sections.push(current)
      current = {
        kind: HEADING_KINDS.get(line.text.trimEnd()) ?? 'other',
        heading: line,
        start: line.start,
        end: innerEnd,
        lines: []
      }
    } else {
      current.lines.push(line)
    }
  }
  sections.push(current)
  const markerRange = (range: { start: number; end: number }): LineRange => ({
    start: bodyStart + range.start,
    end: bodyStart + range.end,
    was: split.body.slice(range.start, range.end)
  })
  return {
    innerStart,
    innerEnd,
    legacyMarkers: block.legacyMarkers && {
      begin: markerRange(block.legacyMarkers.begin),
      end: markerRange(block.legacyMarkers.end)
    },
    lines: scan.lines,
    sections,
    ...ruleLinesOf(scan),
    units: scan.units
  }
}

/** The saved rule lines of the instructions: Every task (and the older Always) bullets, and Docs bullets. */
export function instructionRuleLines(text: string): {
  always: RuleLine[]
  docs: RuleLine[]
  lockedAlways: LockedRuleLine[]
  lockedDocs: LockedRuleLine[]
} | null {
  const block = locateBlock(text)
  if (!block) {
    return null
  }
  const inKind = <T extends { start: number }>(lines: readonly T[], kind: SectionKind): T[] =>
    lines.filter((line) =>
      block.sections.some(
        (section) =>
          section.kind === kind && line.start >= section.start && line.start < section.end
      )
    )
  return {
    always: inKind(block.rules, 'always'),
    docs: inKind(block.rules, 'docs'),
    lockedAlways: inKind(block.locked, 'always'),
    lockedDocs: inKind(block.locked, 'docs')
  }
}

/** The lines Aurox generates in the block, as {@link renderWorkspaceInstructionsBody} gives them. */
export type GeneratedSections = {
  /** The `Team knowledge:` line (an older file's `Team docs:` reads too), null when the settings have none. */
  team: string | null
  /** The Repositories section: heading, blank line, bullets, blank line. */
  repositories: string[]
  /** The Skills and subagents section; empty when nothing is copied or linked. */
  skills: string[]
  /** The Rules section; empty when no rule file is linked. */
  rules: string[]
}

/**
 * The rendered lines in the old "team docs" wording where the saved file still has them that way, so `before` equals
 * the file and the next save rewrites the line once instead of refusing it as hand-edited.
 */
export function withSavedKnowledgeWording(
  rendered: readonly string[],
  savedText: string
): string[] {
  const saved = new Set(savedText.split(/\r?\n/).map((line) => line.trimEnd()))
  return rendered.map((line) => {
    const old = line.startsWith('Team knowledge:')
      ? `Team docs:${line.slice('Team knowledge:'.length)}`
      : line.replace(' · repo knowledge: ', ' · team docs: ')
    return old !== line && saved.has(old.trimEnd()) ? old : line
  })
}

type SavedRepo = WorkspaceInstructionsConfig['repos'][number]

/** Index of `block` as consecutive lines of `lines`, or -1. */
function indexOfBlock(lines: readonly string[], block: readonly string[]): number {
  return lines.findIndex((_, start) =>
    block.every((line, offset) => lines[start + offset] === line)
  )
}

/** The saved repo entries that carry the read-first line (either format): that fact came from the host at the last Apply. */
export function agentsMdReposInSavedText(savedText: string, repos: readonly SavedRepo[]): string[] {
  const saved = savedText.split(/\r?\n/).map((line) => line.trimEnd())
  return repos
    .filter(
      (repo) =>
        indexOfBlock(saved, renderRepositoryLines(repo, true)) !== -1 ||
        renderLegacyRepositoryLines(repo, true).some((block) => indexOfBlock(saved, block) !== -1)
    )
    .map((repo) => repo.path)
}

/**
 * The rendered repository entries in the two older wordings (pre-H3, and the one-line H3) where the saved file still
 * has them that way, so `before` equals the file and the next save rewrites each entry once instead of refusing it as
 * hand-edited.
 */
export function withSavedRepositoryWording(
  rendered: readonly string[],
  savedText: string,
  repos: readonly SavedRepo[]
): string[] {
  const saved = savedText.split(/\r?\n/).map((line) => line.trimEnd())
  let lines = [...rendered]
  for (const repo of repos) {
    for (const hasAgentsMd of [true, false]) {
      const current = renderRepositoryLines(repo, hasAgentsMd)
      // Each older format also comes in the pre-rename "team docs" wording.
      const candidates = renderLegacyRepositoryLines(repo, hasAgentsMd).flatMap((block) => [
        block,
        block.map((line) => line.replace(' · repo knowledge: ', ' · team docs: '))
      ])
      const old = candidates.find(
        (block) => indexOfBlock(saved, block) !== -1 && block.join('\n') !== current.join('\n')
      )
      const at = old ? indexOfBlock(lines, current) : -1
      if (old && at !== -1) {
        lines = [...lines.slice(0, at), ...old, ...lines.slice(at + current.length)]
      }
    }
  }
  // Every older format predates the clone sentence under the heading, so a file in one has no such line to match.
  const intro = lines.indexOf(CLONE_INTRO_LINE)
  if (intro !== -1 && !saved.includes(CLONE_INTRO_LINE) && lines[intro + 1] === '') {
    lines.splice(intro, 2)
  }
  return lines
}

export function generatedSections(lines: readonly string[]): GeneratedSections {
  const sectionAt = (heading: string): string[] => {
    const start = lines.indexOf(heading)
    if (start === -1) {
      return []
    }
    const next = lines.findIndex((line, index) => index > start && HEADING_RE.test(line))
    return lines.slice(start, next === -1 ? undefined : next)
  }
  return {
    team: lines.find((line) => TEAM_LINE_RE.test(line)) ?? null,
    repositories: sectionAt(REPOSITORIES_HEADING),
    skills: sectionAt(SKILLS_HEADING),
    rules: sectionAt(RULES_HEADING)
  }
}
