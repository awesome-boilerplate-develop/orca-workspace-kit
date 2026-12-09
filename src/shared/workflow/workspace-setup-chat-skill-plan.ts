// The setup agent's validated skill plan, and the scan, → the Skills & subagents decisions (spec 3.6b). Pure; a
// merge never moves a decision the member made.
import type { SkillPlan } from '../workspace-kit/skill-plan-schema'
import type { WorkspaceSetupDraft, WorkspaceSetupDraftRepo } from './workspace-setup-draft'
import { includedDraftRepos } from './workspace-setup-draft'
import {
  emptySkillsDraft,
  proposeSkillDecisions,
  reconcileSkillPrefixes,
  skillDecisionKey,
  type WorkspaceSetupSkillsDraft
} from './workspace-setup-skills-draft'
import type { WorkspaceSetupSkillsScan } from './workspace-setup-skills-types'

/** Repos the step covers: the included repositories (the workspace root's own `.claude/` is the target). */
export function skillStepRepos(draft: WorkspaceSetupDraft): WorkspaceSetupDraftRepo[] {
  return includedDraftRepos(draft)
}

/**
 * The skills draft for what the scan found and, when given, Claude's plan. `changedKeys`: decisions whose type or
 * source differ from before, for the ✦ the list shows.
 */
export function refreshSkillsDraft(
  draft: WorkspaceSetupDraft,
  scan: WorkspaceSetupSkillsScan,
  plan: SkillPlan | null
): { skills: WorkspaceSetupSkillsDraft; changedKeys: string[] } {
  const before = draft.skills ?? emptySkillsDraft()
  const repos = skillStepRepos(draft).map((repo) => repo.path)
  const decisions = proposeSkillDecisions(
    scan.found.filter((item) => repos.includes(item.repo)),
    before.decisions,
    plan
  )
  const prior = new Map(before.decisions.map((entry) => [skillDecisionKey(entry), entry]))
  const changedKeys = decisions
    .filter((entry) => {
      const was = prior.get(skillDecisionKey(entry))
      return was !== undefined && (was.type !== entry.type || was.from !== entry.from)
    })
    .map(skillDecisionKey)
  const skills = reconcileSkillPrefixes({ ...before, decisions }, repos, [
    ...scan.root.skills,
    ...scan.root.agents
  ])
  return { skills, changedKeys }
}
