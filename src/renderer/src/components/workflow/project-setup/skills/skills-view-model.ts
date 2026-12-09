// The Skills & subagents list (3.6b) as groups of rows, and what Apply writes for it. Pure: the draft's decisions
// plus the scan's facts; nothing here reads the disk.
import {
  linkedInvocationName,
  repoSkillItemPath,
  rootCopyPath,
  rootLinkPath,
  skillPrefixIgnoreLines,
  type SkillItemKind
} from '../../../../../../shared/workspace-kit/skill-link-paths'
import type { SkillItemType } from '../../../../../../shared/workspace-kit/skill-plan-schema'
import {
  contentsDiffer,
  copiesToRoot,
  newestHolder,
  sameContentRepos,
  skillDecisionKey,
  skillsConfigParts,
  type WorkspaceSetupSkillDecision,
  type WorkspaceSetupSkillsDraft
} from '../../../../../../shared/workflow/workspace-setup-skills-draft'
import { agentNameClashes } from '../../../../../../shared/workflow/workspace-setup-skills-clashes'
import type {
  WorkspaceSetupSkillFound,
  WorkspaceSetupSkillsScan
} from '../../../../../../shared/workflow/workspace-setup-skills-types'

export type SkillRow = {
  key: string
  decision: WorkspaceSetupSkillDecision
  /** The found items behind the row, one per repo that holds it. */
  found: WorkspaceSetupSkillFound[]
  /** Where a secret-looking text sits in the copy source (never the text). */
  secret: { repo: string; file: string; line: number } | null
  /** The subagent `name` another item or the root's also has; Claude loads only one. */
  clash: string | null
  /** Why the item cannot be copied or linked at all. */
  problem: string | null
  /** Repos holding the same name with the same content: a note on the line, never a question. */
  sameContent: string[]
  /** Set only when the member picked Shared for copies that differ: whose copy goes to the root (newest commit proposed). */
  copyQuestion: { repos: string[]; recommended: string } | null
}

export type SkillGroup = {
  id: string
  /** The repo whose prefix the group's links use. */
  repo: string
  rows: SkillRow[]
  needsYou: boolean
}

function foundFor(
  scan: WorkspaceSetupSkillsScan,
  decision: WorkspaceSetupSkillDecision
): WorkspaceSetupSkillFound[] {
  const key = skillDecisionKey(decision)
  return scan.found.filter((item) => skillDecisionKey(item) === key)
}

/** The rows of the list, one group per repo in the scan's order; an item held by several repos is in each of them. */
export function skillGroups(
  draft: WorkspaceSetupSkillsDraft,
  scan: WorkspaceSetupSkillsScan,
  repoOrder: readonly string[]
): SkillGroup[] {
  const clashes = agentNameClashes(scan.found, draft.decisions, scan.root.agents)
  const rows = draft.decisions.flatMap((decision): SkillRow[] => {
    const found = foundFor(scan, decision)
    if (found.length === 0) {
      return []
    }
    const source = decision.from ? found.find((item) => item.repo === decision.from) : undefined
    const secret = copiesToRoot(decision.type) && source?.secret ? source.secret : null
    return [
      {
        key: skillDecisionKey(decision),
        decision,
        found,
        secret: secret && source ? { repo: source.repo, ...secret } : null,
        clash: clashes.get(skillDecisionKey(decision)) ?? null,
        problem: found.find((item) => item.problem !== null)?.problem ?? null,
        sameContent: sameContentRepos(found),
        copyQuestion:
          decision.type === 'shared' && contentsDiffer(found)
            ? {
                repos: found.filter((item) => item.problem === null).map((item) => item.repo),
                recommended: newestHolder(found).repo
              }
            : null
      }
    ]
  })
  // A name several repos hold stays in each holder's group: its Type is not a property of one repo.
  return repoOrder.flatMap((id): SkillGroup[] => {
    const own = rows.filter((row) => row.found.some((item) => item.repo === id))
    return own.length === 0
      ? []
      : [
          {
            id,
            repo: id,
            rows: own,
            needsYou: own.some((row) => row.secret !== null || row.clash !== null)
          }
        ]
  })
}

export type SkillAction = 'copy' | 'link' | 'leave'

export const actionOf = (type: SkillItemType): SkillAction =>
  copiesToRoot(type) ? 'copy' : type === 'repo-specific' ? 'link' : 'leave'

export function actionCounts(draft: WorkspaceSetupSkillsDraft): Record<SkillAction, number> {
  const counts = { copy: 0, link: 0, leave: 0 }
  for (const decision of draft.decisions) {
    counts[actionOf(decision.type)] += decision.type === 'repo-specific' ? decision.repos.length : 1
  }
  return counts
}

/** The Type every row of a set shares, or `mixed`. */
export function sharedType(rows: readonly SkillRow[]): SkillItemType | 'mixed' {
  const types = new Set(rows.map((row) => row.decision.type))
  return types.size === 1 ? ([...types][0] ?? 'mixed') : 'mixed'
}

/** A row set to `type`: copies come from the holder with the newest commit (or the kept source), links stay in the repos listed. */
export function withSkillType(
  row: SkillRow,
  type: SkillItemType,
  repoOrder: readonly string[]
): WorkspaceSetupSkillDecision {
  const { decision, found } = row
  const base = { ...decision, type, memberEdited: true }
  if (!copiesToRoot(type)) {
    const { from: _from, ...rest } = base
    return type === 'repo-specific' && decision.repos.length === 0
      ? { ...rest, repos: found.map((item) => item.repo) }
      : rest
  }
  const kept = decision.from && decision.repos.includes(decision.from) ? decision.from : undefined
  const from =
    kept ??
    (found.length > 0 ? newestHolder(found).repo : undefined) ??
    repoOrder.find((repo) => decision.repos.includes(repo))
  return from === undefined ? base : { ...base, from }
}

export type SkillApplyLines = {
  links: string[]
  copies: string[]
  ignore: string[]
  instructions: string[]
}

/** What Apply writes in the root for the draft's decisions: the lines the details dialog lists. */
export function skillApplyLines(
  draft: WorkspaceSetupSkillsDraft,
  includedRepos: ReadonlySet<string>,
  agentLinkMode: 'link' | 'copy' = 'link'
): SkillApplyLines {
  const { skills, prefixByRepo } = skillsConfigParts(
    'multi-repo',
    draft,
    includedRepos,
    agentLinkMode
  )
  if (!skills) {
    return { links: [], copies: [], ignore: [], instructions: [] }
  }
  return {
    links: skills.linked.map((entry) => {
      const prefix = prefixByRepo[entry.repo] ?? '?'
      const mode = entry.mode === 'copy' ? ' (copied: this system cannot link subagents)' : ''
      return `${rootLinkPath(entry.kind, prefix, entry.name)}  →  ${entry.repo}/${repoSkillItemPath(entry.kind, entry.name)}${mode}`
    }),
    copies: skills.copied.map(
      (entry) =>
        `${rootCopyPath(entry.kind, entry.name)}  ←  copied from ${entry.from}/${repoSkillItemPath(entry.kind, entry.name)}`
    ),
    ignore: skillPrefixIgnoreLines(Object.values(prefixByRepo)),
    instructions: [
      '## Skills and subagents',
      'When working in a repository, use its own skills and subagents first (linked here as `<prefix>-<name>`),',
      "then the workspace's, then your global ones."
    ]
  }
}

/** The example a prefix strip shows: how the first repo-specific item of the repo is invoked once linked. */
export function prefixExample(
  prefix: string,
  rows: readonly SkillRow[]
): { kind: SkillItemKind; text: string } | null {
  const row = rows.find((candidate) => candidate.decision.type === 'repo-specific')
  if (!row) {
    return null
  }
  const { kind, name } = row.decision
  return kind === 'skill'
    ? { kind, text: `/${linkedInvocationName(prefix, name)}` }
    : { kind, text: rootLinkPath(kind, prefix, name) }
}
