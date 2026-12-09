// The member's changes to the Skills & subagents answers, as new drafts (applied with the `skills` member edit).
import {
  skillDecisionKey,
  type WorkspaceSetupSkillDecision,
  type WorkspaceSetupSkillsDraft
} from '../../../../../../shared/workflow/workspace-setup-skills-draft'

export function withDecisions(
  draft: WorkspaceSetupSkillsDraft,
  changed: readonly WorkspaceSetupSkillDecision[]
): WorkspaceSetupSkillsDraft {
  const byKey = new Map(changed.map((decision) => [skillDecisionKey(decision), decision]))
  return {
    ...draft,
    decisions: draft.decisions.map((decision) => byKey.get(skillDecisionKey(decision)) ?? decision)
  }
}

/** A prefix the member typed is theirs: a later scan or plan never regenerates it. */
export function withPrefix(
  draft: WorkspaceSetupSkillsDraft,
  repo: string,
  prefix: string
): WorkspaceSetupSkillsDraft {
  return {
    ...draft,
    prefixes: { ...draft.prefixes, [repo]: prefix },
    prefixesSetByMember: [...new Set([...(draft.prefixesSetByMember ?? []), repo])]
  }
}

/**
 * Settings page: the saved config as it is, plus what the repositories hold that it does not cover, with the
 * proposed type. Only what the member then edits (or accepts) becomes part of the saved draft.
 */
export function withNewSkillItems(
  saved: WorkspaceSetupSkillsDraft,
  proposal: WorkspaceSetupSkillsDraft
): { view: WorkspaceSetupSkillsDraft; newKeys: ReadonlySet<string> } {
  const known = new Set(saved.decisions.map(skillDecisionKey))
  const added = proposal.decisions.filter((decision) => !known.has(skillDecisionKey(decision)))
  return {
    view: {
      ...saved,
      decisions: [...saved.decisions, ...added],
      prefixes: { ...proposal.prefixes, ...saved.prefixes }
    },
    newKeys: new Set(added.map(skillDecisionKey))
  }
}

/** What an edit of the settings view saves: the saved items, the ones the member touched, and their prefixes. */
export function savedSkillsAfterEdit(
  next: WorkspaceSetupSkillsDraft,
  saved: WorkspaceSetupSkillsDraft,
  acceptAll: boolean
): WorkspaceSetupSkillsDraft {
  const known = new Set(saved.decisions.map(skillDecisionKey))
  const decisions = next.decisions.filter(
    (decision) => acceptAll || known.has(skillDecisionKey(decision)) || decision.memberEdited
  )
  const repos = new Set(decisions.flatMap((decision) => decision.repos))
  const own = new Set([...Object.keys(saved.prefixes), ...(next.prefixesSetByMember ?? [])])
  return {
    ...next,
    skipped: false,
    decisions,
    prefixes: Object.fromEntries(
      Object.entries(next.prefixes).filter(
        ([repo]) => acceptAll || own.has(repo) || repos.has(repo)
      )
    )
  }
}
