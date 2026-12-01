// The Rules table → what Apply writes (spec 3.5): `.workspace/rules/` files, the Always section and doc links of
// `.workspace/instructions.md`. Pure; the plan builder, the runner and Review all read it from the same draft.
import type { WorkspaceDocLink } from '../workspace-kit/workspace-instructions-body'
import { ruleBulletLine } from '../workspace-kit/workspace-instructions-body'
import { foldWorkspacePath } from '../workspace-kit/workspace-repo-folder'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupRuleDecision,
  WorkspaceSetupRuleFile
} from './workspace-setup-draft'
import type { WorkspaceSetupPlanProblem } from './workspace-setup-plan-types'

export type RuleTableOutputs = {
  /** One file per `.workspace/rules/` name; its lines are added to a file already there. */
  files: WorkspaceSetupRuleFile[]
  /** New Always lines; ones the body already has are left out. */
  alwaysLines: string[]
  /** New Docs lines; ones the body already has are left out. */
  docLinks: WorkspaceDocLink[]
  /** `merge-skill` rows: setup does not edit skills yet, so Review says they are not written. */
  skillMerges: number
  /** Rows going to a rule file with no file name or no `when` line: nothing to write them to. */
  unplaced: WorkspaceSetupRuleDecision[]
  /** Unticked rows: shown, never written. */
  leftOut: number
}

const EMPTY: RuleTableOutputs = {
  files: [],
  alwaysLines: [],
  docLinks: [],
  skillMerges: 0,
  unplaced: [],
  leftOut: 0
}

/**
 * `keep` stays in AGENTS.md only for a multi-repo rule already there; any other `keep` (a single-repo table saved
 * before `always` existed) is the Always section, since setup writes no core rule into AGENTS.md.
 */
function alwaysTarget(draft: WorkspaceSetupDraft, decision: WorkspaceSetupRuleDecision): boolean {
  return (
    decision.action === 'always' || draft.kind === 'single-repo' || decision.origin !== 'agents-md'
  )
}

/**
 * One rule file's `when`: the member's for that file, else a row's the member set, else the first agent row's. A
 * later agent row for the same file never overrides what the member set (render, merge and write all read this).
 */
export function ruleFileWhen(
  rules: Pick<WorkspaceSetupDraft['rules'], 'decisions' | 'fileWhen'>,
  file: string
): string | undefined {
  const key = foldWorkspacePath(file)
  const member = rules.fileWhen?.[key]
  if (member !== undefined) {
    return member
  }
  const rows = rules.decisions.filter(
    (row) =>
      row.action === 'move-to-rules' &&
      row.ruleFile !== null &&
      !row.removed &&
      foldWorkspacePath(row.ruleFile) === key
  )
  const edited = rows.find((row) => row.memberEdits?.includes('when') && row.when?.trim())
  return (edited ?? rows.find((row) => row.when?.trim()))?.when
}

/** The rows Apply writes: not removed, and ticked. */
export function isWrittenRule(decision: WorkspaceSetupRuleDecision): boolean {
  return decision.removed !== true && decision.included !== false
}

export function ruleTableOutputs(draft: WorkspaceSetupDraft): RuleTableOutputs {
  if (draft.rules.skipped || draft.rules.decisions.length === 0) {
    return EMPTY
  }
  const groups = new Map<string, WorkspaceSetupRuleDecision[]>()
  const alwaysLines: string[] = []
  const docLinks: WorkspaceDocLink[] = []
  const unplaced: WorkspaceSetupRuleDecision[] = []
  let skillMerges = 0
  let leftOut = 0
  const knownAlways = new Set((draft.rules.alwaysLines ?? []).map((line) => line.trim()))
  const knownDocs = new Set(
    draft.docs.links.flatMap((link) => ('line' in link ? [link.line.trim()] : []))
  )
  for (const decision of draft.rules.decisions) {
    if (!isWrittenRule(decision)) {
      leftOut += decision.removed === true ? 0 : 1
      continue
    }
    const line = ruleBulletLine(decision.title)
    switch (decision.action) {
      case 'move-to-rules': {
        if (!decision.ruleFile) {
          unplaced.push(decision)
          break
        }
        const key = foldWorkspacePath(decision.ruleFile)
        groups.set(key, [...(groups.get(key) ?? []), decision])
        break
      }
      case 'keep':
      case 'always':
        if (alwaysTarget(draft, decision) && !knownAlways.has(line)) {
          knownAlways.add(line)
          alwaysLines.push(line)
        }
        break
      case 'doc-link':
        if (!knownDocs.has(line)) {
          knownDocs.add(line)
          docLinks.push({ line, target: null })
        }
        break
      case 'merge-skill':
        skillMerges += 1
        break
    }
  }
  const files: WorkspaceSetupRuleFile[] = []
  for (const rows of groups.values()) {
    const when = ruleFileWhen(draft.rules, rows[0].ruleFile ?? '')
    if (when === undefined || when.trim() === '') {
      unplaced.push(...rows)
      continue
    }
    const lines = [...new Set(rows.map((row) => ruleBulletLine(row.title)))]
    files.push({
      file: rows[0].ruleFile ?? '',
      when,
      content: `${lines.join('\n')}\n`,
      addLines: true
    })
  }
  return { files, alwaysLines, docLinks, skillMerges, unplaced, leftOut }
}

/** Table rows Apply cannot place, addressed to the Rules step. */
export function ruleTableProblems(outputs: RuleTableOutputs): WorkspaceSetupPlanProblem[] {
  return outputs.unplaced.map((decision) => ({
    field: `rules.${decision.id}`,
    message: decision.ruleFile
      ? `“${decision.title}” has no “when” line for ${decision.ruleFile}; choose another place for it, or ask the setup agent to place it.`
      : `“${decision.title}” moves to .workspace/rules/ but names no file; choose another place for it, or ask the setup agent to place it.`
  }))
}
