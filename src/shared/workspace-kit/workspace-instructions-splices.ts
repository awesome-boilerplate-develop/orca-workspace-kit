// A rerun's edit of `.workspace/instructions.md` as exact byte-range splices: the Rules pane's lines in the Every task
// and Docs sections are cut, replaced or added line by line, and the sections Aurox generates are replaced only while
// they still read exactly as Aurox wrote them. Anything else is refused, never guessed at.
import { sameWorkspaceConfig } from './workspace-instructions-owned-keys'
import { detectLineEnding } from './marked-block'
import type { FileSplice } from './workspace-file-splices'
import { applyFileSplices, rebaseFileSplices } from './workspace-file-splices'
import {
  generatedBlockMarkerLines,
  instructionsFrontmatterSplice,
  readWorkspaceInstructions
} from './workspace-instructions'
import type { GeneratedSections, LocatedBlock, SectionKind } from './workspace-instructions-blocks'
import { instructionRuleLines, locateBlock } from './workspace-instructions-blocks'
import {
  addBullets,
  sameLines,
  sectionSplice,
  teamSplice
} from './workspace-instructions-section-splices'
import type { LiveRuleRequirement } from './workspace-live-rule-requirement'
import type { WorkspaceInstructionsConfig } from './workspace-instructions-config'
import type { RuleLine } from './workspace-rule-lines'
import { normalizeBulletLine } from './workspace-rule-line-text'
import { ruleLineText, safeRuleLineEdit, withRuleLineText } from './workspace-rule-lines'

export type InstructionsRowChange = {
  place: 'always' | 'docs'
  start: number
  end: number
  was: string
  /** `null` removes the line. */
  text: string | null
  /** Where a removed line's rule went (a move): the removal runs only while that place still holds it. */
  movedTo?: LiveRuleRequirement
}

export type InstructionsEditInput = {
  /** The text the member's edits started from. */
  text: string
  config: WorkspaceInstructionsConfig
  rows: readonly InstructionsRowChange[]
  /** New bullet lines for the Every task and Docs sections. */
  alwaysAdds: readonly string[]
  docAdds: readonly string[]
  /** What Aurox renders from the file as it is: the generated sections must read exactly so to be replaced. */
  before: GeneratedSections
  /** The generated sections with the settings' changes (rule links added). */
  after: GeneratedSections
  /** The generated sections once removed rule files are gone too (their links dropped). */
  final: GeneratedSections
}

export type InstructionsEditPlan =
  | {
      ok: true
      /** Everything that adds or edits, planned against the file as read. */
      add: FileSplice[]
      /** Removals (and the link drops), for the file as `add` leaves it. */
      remove: FileSplice[]
    }
  | { ok: false; reason: string }

const refuse = (reason: string): { ok: false; reason: string } => ({ ok: false, reason })

/** The rows' splices into `add` and `remove`, and which texts survive per place. */
function rowSplices(
  text: string,
  block: LocatedBlock,
  rows: readonly InstructionsRowChange[],
  add: FileSplice[],
  remove: FileSplice[],
  strong: boolean
): { survivors: Record<'always' | 'docs', string[]> } | { reason: string } {
  const byRange = new Map(block.rules.map((rule) => [`${rule.start}:${rule.end}`, rule]))
  const placeOf = (rule: RuleLine): SectionKind | undefined =>
    block.sections.find((section) => rule.start >= section.start && rule.start < section.end)?.kind
  const changed = new Map<number, string | null>()
  for (const row of rows) {
    const line = byRange.get(`${row.start}:${row.end}`)
    if (!line || line.raw !== row.was || placeOf(line) !== row.place || changed.has(line.start)) {
      return { reason: 'a saved line moved or changed' }
    }
    if (row.text === null) {
      remove.push({
        start: line.start,
        end: line.next,
        was: text.slice(line.start, line.next),
        text: ''
      })
      changed.set(line.start, null)
      continue
    }
    if (!safeRuleLineEdit(line.text, row.text)) {
      return { reason: 'edited text would change how the file reads' }
    }
    const raw = withRuleLineText(line.raw, row.text, strong)
    changed.set(line.start, ruleLineText(raw))
    if (raw !== line.raw) {
      add.push({ start: line.start, end: line.end, was: line.raw, text: raw })
    }
  }
  const survivors: Record<'always' | 'docs', string[]> = { always: [], docs: [] }
  for (const rule of block.rules) {
    const place = placeOf(rule)
    const kept = changed.has(rule.start) ? changed.get(rule.start) : rule.text
    if ((place === 'always' || place === 'docs') && typeof kept === 'string') {
      survivors[place].push(kept)
    }
  }
  return { survivors }
}

/**
 * What the member owns in the block as the parser reads it: every piece of the member's own sections, and in Every
 * task and Docs the pieces that are not rule rows (prose, locked bullets). Edits leave these exactly as they were.
 */
function memberUnits(block: LocatedBlock | null, teamLine: string | null): string[] | null {
  if (!block) {
    return null
  }
  // Why: the Team knowledge line is Aurox's own (teamSplice owns it), so adding or removing it is not a member edit.
  let teamSkipped = teamLine === null
  return block.units.flatMap((unit) => {
    if (!teamSkipped && unit.text === `paragraph:${teamLine}`) {
      teamSkipped = true
      return []
    }
    const kind = block.sections.find(
      (section) => unit.start >= section.start && unit.start < section.end
    )?.kind
    const kept =
      kind === 'other' ||
      ((kind === 'always' || kind === 'docs') &&
        !unit.text.startsWith('heading:') &&
        (!unit.bullet || unit.locked))
    return kept ? [unit.text] : []
  })
}

function sameMemberUnits(
  before: LocatedBlock,
  after: LocatedBlock | null,
  teamBefore: string | null,
  teamAfter: string | null
): boolean {
  const was = memberUnits(before, teamBefore)
  const now = memberUnits(after, teamAfter)
  return was !== null && now !== null && was.join('\u0000') === now.join('\u0000')
}

function changesNothing(input: InstructionsEditInput, saved: WorkspaceInstructionsConfig): boolean {
  const { before, after, final } = input
  return (
    sameWorkspaceConfig(saved, input.config) &&
    input.rows.length === 0 &&
    input.alwaysAdds.length === 0 &&
    input.docAdds.length === 0 &&
    before.team === after.team &&
    sameLines(before.repositories, after.repositories) &&
    sameLines(before.skills, after.skills) &&
    sameLines(before.rules, after.rules) &&
    sameLines(after.rules, final.rules)
  )
}

/**
 * Splices for the instructions: the frontmatter patched, row lines edited, cut or added, and generated sections
 * replaced. The result is read again and must hold the new config and exactly the planned rule lines.
 */
export function planInstructionsEdit(input: InstructionsEditInput): InstructionsEditPlan {
  const plan = planWith(input, false)
  // The file's own content can change how a lighter form reads: the strongest form of Aurox's lines is tried too.
  if (plan.ok) {
    return plan
  }
  const strong = planWith(input, true)
  return strong.ok ? strong : plan
}

function planWith(input: InstructionsEditInput, strong: boolean): InstructionsEditPlan {
  const { text } = input
  const read = readWorkspaceInstructions(text)
  // Nothing to write: the file is not asked to be readable as a block.
  if (read.ok && changesNothing(input, read.config)) {
    return { ok: true, add: [], remove: [] }
  }
  const block = locateBlock(text)
  if (!block || !read.ok) {
    return refuse('the generated block does not read')
  }
  const eol = detectLineEnding(text)
  const add: FileSplice[] = []
  const remove: FileSplice[] = []
  const frontmatter = instructionsFrontmatterSplice(text, input.config)
  if (!frontmatter.ok) {
    return refuse(`the frontmatter does not update (${frontmatter.error})`)
  }
  if (frontmatter.splice) {
    add.push(frontmatter.splice)
  }
  const rows = rowSplices(text, block, input.rows, add, remove, strong)
  if ('reason' in rows) {
    return refuse(rows.reason)
  }
  const fresh = (adds: readonly string[], place: 'always' | 'docs'): string[] => {
    const present = new Set(rows.survivors[place])
    return [...new Set(adds.map((line) => normalizeBulletLine(line.trim(), strong)))].filter(
      (line) => line !== '' && !present.has(ruleLineText(line) ?? line)
    )
  }
  const appended = { always: fresh(input.alwaysAdds, 'always'), docs: fresh(input.docAdds, 'docs') }
  const edits: (FileSplice | null | { reason: string })[] = [
    teamSplice(block, input.before.team, input.after.team, eol, text),
    sectionSplice(
      block,
      'repositories',
      input.before.repositories,
      input.after.repositories,
      eol,
      text
    ),
    sectionSplice(block, 'skills', input.before.skills, input.after.skills, eol, text),
    sectionSplice(block, 'rules', input.before.rules, input.after.rules, eol, text),
    ...(['always', 'docs'] as const).map((place) =>
      appended[place].length > 0 ? addBullets(text, block, place, appended[place], eol) : null
    )
  ]
  for (const edit of edits) {
    if (edit && 'reason' in edit) {
      return refuse(edit.reason)
    }
    if (edit) {
      add.push(edit)
    }
  }
  // A legacy block's markers are replaced along with a real change, never on their own.
  if (block.legacyMarkers && add.length + remove.length > 0) {
    const markers = generatedBlockMarkerLines()
    add.push(
      { ...block.legacyMarkers.begin, text: markers.begin },
      { ...block.legacyMarkers.end, text: markers.end }
    )
  }
  const first = applyFileSplices(text, add)
  const moved = first === null ? null : rebaseFileSplices(remove, add)
  if (first === null || moved === null) {
    return refuse('the planned changes overlap')
  }
  // Dropping a removed rule file's link comes after the file is gone, over what the first pass wrote.
  const late: FileSplice[] = []
  const afterFirst = rulesLinkDrop(first, input)
  if (afterFirst === 'refused') {
    return refuse('the Rules section does not read as Aurox wrote it')
  }
  if (afterFirst) {
    late.push(afterFirst)
  }
  const final = applyFileSplices(first, [...moved, ...late])
  const expectedConfig = input.config
  const written = final === null ? null : readWorkspaceInstructions(final)
  const rules = final === null ? null : instructionRuleLines(final)
  if (
    final === null ||
    !sameMemberUnits(block, locateBlock(final), input.before.team, input.after.team) ||
    !written?.ok ||
    !sameWorkspaceConfig(written.config, expectedConfig) ||
    !rules ||
    rules.always.map((rule) => rule.text).join('\n') !==
      [...rows.survivors.always, ...appended.always.map((line) => ruleLineText(line) ?? line)].join(
        '\n'
      ) ||
    rules.docs.map((rule) => rule.text).join('\n') !==
      [...rows.survivors.docs, ...appended.docs.map((line) => ruleLineText(line) ?? line)].join(
        '\n'
      )
  ) {
    return refuse('the planned file does not read back as planned')
  }
  return { ok: true, add, remove: [...moved, ...late] }
}

/** The splice, in the text after the first pass, that takes the links of removed rule files out of the Rules section. */
function rulesLinkDrop(first: string, input: InstructionsEditInput): FileSplice | 'refused' | null {
  if (sameLines(input.after.rules, input.final.rules)) {
    return null
  }
  const block = locateBlock(first)
  if (!block) {
    return 'refused'
  }
  const eol = detectLineEnding(first)
  const result = sectionSplice(block, 'rules', input.after.rules, input.final.rules, eol, first)
  return result && 'reason' in result ? 'refused' : result
}
