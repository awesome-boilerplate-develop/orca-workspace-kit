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
