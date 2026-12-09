// The Skills & subagents step's answers (spec 3.6b) and what they become: the config's `skills`, `repos[].skillPrefix`,
// and the copies and links Apply makes. Pure; the host's scan and dry run supply the facts.
import type { SkillPlan } from '../workspace-kit/skill-plan-schema'
import type { SkillItemType } from '../workspace-kit/skill-plan-schema'
import { skillItemNameError, type SkillItemKind } from '../workspace-kit/skill-link-paths'
import { skillPrefixProblem, suggestSkillPrefixes } from '../workspace-kit/skill-link-prefix'
import type {
  WorkspaceInstructionsConfig,
  WorkspaceSkillsConfig
} from '../workspace-kit/workspace-instructions-config'
import type {
  WorkspaceSetupSkillFound,
  WorkspaceSetupSkillWork
} from './workspace-setup-skills-types'

export type { SkillItemType }

export type WorkspaceSetupSkillDecision = {
  kind: SkillItemKind
  name: string
  type: SkillItemType
  /** Every listed repo that holds it. */
  repos: string[]
  /** `shared` and `duplicate`: the repo whose version is copied. */
  from?: string
  /** The member set the type or source; a later plan or scan never overrides it. */
  memberEdited?: boolean
  /** Claude's one line on why (skill plan). */
  why?: string
}

export type WorkspaceSetupSkillsDraft = {
  /** Skip step: nothing is copied or linked; the config says `skills: null`. */
  skipped: boolean
  decisions: WorkspaceSetupSkillDecision[]
  /** Link prefix by repo path; one the member typed is in `prefixesSetByMember` and never regenerated. */
  prefixes: Record<string, string>
  prefixesSetByMember?: string[]
}

export function emptySkillsDraft(): WorkspaceSetupSkillsDraft {
  return { skipped: false, decisions: [], prefixes: {} }
}

export const skillDecisionKey = (item: { kind: SkillItemKind; name: string }): string =>
  `${item.kind}:${item.name.toLowerCase()}`

export const copiesToRoot = (type: SkillItemType): boolean =>
  type === 'shared' || type === 'duplicate'

const newest = (found: readonly WorkspaceSetupSkillFound[]): WorkspaceSetupSkillFound =>
  found.reduce((best, item) => (item.newestMs > best.newestMs ? item : best))

/** What the rules alone propose for a name found in these repos (3.6b): the default before the plan or the member. */
function ruleProposal(group: readonly WorkspaceSetupSkillFound[]): {
  type: SkillItemType
  from?: string
} {
  if (group.every((item) => item.installed || item.problem !== null)) {
    return { type: 'installed' }
  }
  const usable = group.filter((item) => item.problem === null)
  if (usable.length === 1 && group.length === 1) {
    return { type: 'repo-specific' }
  }
  // A copy source must be free of secret-looking text; with none, the items stay in their repos.
  const clean = usable.filter((item) => item.secret === null)
  if (clean.length === 0) {
    return { type: 'repo-specific' }
  }
  const same = new Set(usable.map((item) => item.signature)).size === 1
  return { type: same ? 'shared' : 'duplicate', from: newest(clean).repo }
}

function groupFound(
  found: readonly WorkspaceSetupSkillFound[]
): Map<string, WorkspaceSetupSkillFound[]> {
  const groups = new Map<string, WorkspaceSetupSkillFound[]>()
  for (const item of found) {
    const key = skillDecisionKey(item)
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return groups
}

/**
 * The decisions for what the scan found: the member's own stay as they are, then Claude's plan, then the rules. A
 * name that is no longer found is dropped. Order is the scan's, so a rerun writes the same file.
 */
export function proposeSkillDecisions(
  found: readonly WorkspaceSetupSkillFound[],
  current: readonly WorkspaceSetupSkillDecision[],
  plan: SkillPlan | null
): WorkspaceSetupSkillDecision[] {
  const mine = new Map(current.filter((d) => d.memberEdited).map((d) => [skillDecisionKey(d), d]))
  const before = new Map(current.map((d) => [skillDecisionKey(d), d]))
  const planned = new Map((plan?.items ?? []).map((item) => [skillDecisionKey(item), item]))
  const groups = groupFound(found)
  const proposed = [...groups.entries()].map(([key, group]) => {
    const { kind, name } = group[0]
    const repos = [...new Set(group.map((item) => item.repo))]
    const kept = mine.get(key)
    if (kept) {
      return {
        ...kept,
        // A repo-specific item stays linked only where the member linked it; a new holder is theirs to add.
        repos: kept.type === 'repo-specific' ? kept.repos.filter((r) => repos.includes(r)) : repos,
        ...(kept.from && !repos.includes(kept.from) ? { from: undefined } : {})
      }
    }
    const rules = ruleProposal(group)
    // Claude's plan wins over what an earlier plan or the rules chose; with no word in this plan, the earlier stays.
    const item = planned.get(key) ?? before.get(key)
    const type = item?.type ?? rules.type
    const wanted = item?.from !== undefined && repos.includes(item.from) ? item.from : undefined
    const decision: WorkspaceSetupSkillDecision = { kind, name, type, repos }
    if (copiesToRoot(type)) {
      decision.from = wanted ?? rules.from ?? newest(group).repo
    }
    if (item?.why) {
      decision.why = item.why
    }
    return decision
  })
  // A copy the root already holds stays when its source left the repos: nothing removes it.
  const keptCopies = [...mine.entries()].filter(
    ([key, d]) => !groups.has(key) && copiesToRoot(d.type) && d.from !== undefined
  )
  return [...proposed, ...keptCopies.map(([, d]) => d)]
}

/** Repos whose repo-specific items get linked: those with a link need a prefix. */
export function linkedRepos(
  draft: WorkspaceSetupSkillsDraft,
  includedRepos: ReadonlySet<string>
): string[] {
  const repos: string[] = []
  for (const decision of draft.decisions) {
    if (decision.type !== 'repo-specific') {
      continue
    }
    for (const repo of decision.repos) {
      if (includedRepos.has(repo) && !repos.includes(repo)) {
        repos.push(repo)
      }
    }
  }
  return repos
}

/**
 * The prefix of every included repo: the member's kept, the rest generated from all the repos' names (the shared
 * project word comes from all of them) and clear of what the root already holds.
 */
export function reconcileSkillPrefixes(
  draft: WorkspaceSetupSkillsDraft,
  repoPaths: readonly string[],
  rootNames: Iterable<string>
): WorkspaceSetupSkillsDraft {
  const fixed = Object.fromEntries(
    (draft.prefixesSetByMember ?? [])
      .filter((repo) => repoPaths.includes(repo) && draft.prefixes[repo] !== undefined)
      .map((repo) => [repo, draft.prefixes[repo]])
  )
  const suggested = suggestSkillPrefixes(repoPaths, { reserved: rootNames, fixed })
  return {
    ...draft,
    prefixes: Object.fromEntries(repoPaths.map((repo) => [repo, suggested[repo].prefix]))
  }
}

export type WorkspaceSkillsConfigParts = {
  /** `null`: the member skipped the step; undefined: nothing to write (single-repo, or nothing copied or linked). */
  skills: WorkspaceSkillsConfig | null | undefined
  /** `repos[].skillPrefix` for the repos that have a link. */
  prefixByRepo: Record<string, string>
}

/**
 * `agentLinkMode` is the host's (`copy` where a subagent cannot be linked): such subagents are written `mode: copy`.
 */
export function skillsConfigParts(
  kind: 'multi-repo' | 'single-repo',
  draft: WorkspaceSetupSkillsDraft | undefined,
  includedRepos: ReadonlySet<string>,
  agentLinkMode: 'link' | 'copy' = 'link'
): WorkspaceSkillsConfigParts {
  if (kind !== 'multi-repo' || !draft) {
    return { skills: undefined, prefixByRepo: {} }
  }
  if (draft.skipped) {
    return { skills: null, prefixByRepo: {} }
  }
  const copied: WorkspaceSkillsConfig['copied'] = []
  const linked: WorkspaceSkillsConfig['linked'] = []
  for (const decision of draft.decisions) {
    if (copiesToRoot(decision.type) && decision.from && includedRepos.has(decision.from)) {
      copied.push({ kind: decision.kind, name: decision.name, from: decision.from })
    } else if (decision.type === 'repo-specific') {
      for (const repo of decision.repos.filter((candidate) => includedRepos.has(candidate))) {
        linked.push(
          decision.kind === 'agent' && agentLinkMode === 'copy'
            ? { kind: 'agent', name: decision.name, repo, mode: 'copy' }
            : { kind: decision.kind, name: decision.name, repo }
        )
      }
    }
  }
  if (copied.length === 0 && linked.length === 0) {
    return { skills: undefined, prefixByRepo: {} }
  }
  const prefixByRepo: Record<string, string> = {}
  for (const entry of linked) {
    const prefix = draft.prefixes[entry.repo]
    if (prefix !== undefined) {
      prefixByRepo[entry.repo] = prefix
    }
  }
  return { skills: { copied, linked }, prefixByRepo }
}

/** The repos' prefixes as the saved config holds them. */
function savedPrefixes(saved: WorkspaceInstructionsConfig | null): Record<string, string> {
  return Object.fromEntries(
    (saved?.repos ?? []).flatMap((repo) =>
      repo.skillPrefix ? [[repo.path, repo.skillPrefix]] : []
    )
  )
}

/**
 * The copies and links Apply makes for `config` (what the draft writes), and the removal of links an earlier setup
 * made that `config` no longer lists or lists under another prefix. `saved`: the config on disk now, if any.
 */
export function skillWorkFor(
  config: WorkspaceInstructionsConfig,
  saved: WorkspaceInstructionsConfig | null
): { repos: string[]; items: WorkspaceSetupSkillWork[] } {
  const skills = config.skills
  const savedSkills = saved?.skills ?? null
  const prefixes = Object.fromEntries(
    config.repos.flatMap((repo) => (repo.skillPrefix ? [[repo.path, repo.skillPrefix]] : []))
  )
  const items: WorkspaceSetupSkillWork[] = []
  const copiedBefore = new Set((savedSkills?.copied ?? []).map((c) => `${c.kind}:${c.name}`))
  for (const entry of skills?.copied ?? []) {
    items.push({
      action: 'copy',
      kind: entry.kind,
      name: entry.name,
      from: entry.from,
      ...(copiedBefore.has(`${entry.kind}:${entry.name}`) ? { alreadyCopied: true } : {})
    })
  }
  const wanted = new Set<string>()
  for (const entry of skills?.linked ?? []) {
    const prefix = prefixes[entry.repo]
    if (prefix === undefined) {
      continue
    }
    wanted.add(`${entry.kind}:${entry.repo}:${prefix}:${entry.name}`)
    items.push({ action: 'link', kind: entry.kind, name: entry.name, repo: entry.repo, prefix })
  }
  const before = savedPrefixes(saved)
  for (const entry of savedSkills?.linked ?? []) {
    const prefix = before[entry.repo]
    if (
      prefix !== undefined &&
      !wanted.has(`${entry.kind}:${entry.repo}:${prefix}:${entry.name}`)
    ) {
      items.push({ action: 'unlink', kind: entry.kind, name: entry.name, repo: entry.repo, prefix })
    }
  }
  const repos = [
    ...new Set([
      ...config.repos.map((repo) => repo.path),
      ...(savedSkills?.linked ?? []).map((entry) => entry.repo)
    ])
  ]
  return { repos, items }
}

export type WorkspaceSkillsDraftProblem = { field: string; message: string }

/** Blocking problems of the step's answers: prefixes and names the files could not carry. */
export function checkSkillsDraft(
  kind: 'multi-repo' | 'single-repo',
  draft: WorkspaceSetupSkillsDraft | undefined,
  includedRepos: ReadonlySet<string>
): WorkspaceSkillsDraftProblem[] {
  if (kind !== 'multi-repo' || !draft || draft.skipped) {
    return []
  }
  const problems: WorkspaceSkillsDraftProblem[] = []
  const used = new Map<string, string>()
  for (const repo of linkedRepos(draft, includedRepos)) {
    const prefix = draft.prefixes[repo]
    const bad = prefix === undefined ? 'needs a link prefix' : skillPrefixProblem(prefix)
    if (bad !== null) {
      problems.push({
        field: `skills.prefix.${repo}`,
        message: `${repo}: the link prefix must be a-z and 0-9, 3-14 characters`
      })
    } else if (used.has(prefix)) {
      problems.push({
        field: `skills.prefix.${repo}`,
        message: `${repo}: the link prefix ${prefix} is also ${used.get(prefix)}'s`
      })
    } else {
      used.set(prefix, repo)
    }
  }
  const places = new Map<string, string>()
  for (const decision of draft.decisions) {
    const nameProblem = skillItemNameError(decision.kind, decision.name)
    if (nameProblem !== null) {
      problems.push({ field: 'skills.items', message: `${decision.name}: ${nameProblem}` })
    }
    if (copiesToRoot(decision.type)) {
      const place = `${decision.kind}:${decision.name.replace(/\//g, '-').toLowerCase()}`
      if (places.has(place)) {
        problems.push({
          field: 'skills.items',
          message: `${decision.name} and ${places.get(place)} would be copied to the same place in the root`
        })
      }
      places.set(place, decision.name)
    }
  }
  return problems
}
