// The Apply rows of the Skills & subagents step (spec 3.6b, 3.9): one row per group, each with per-item results.
// Pure: the host's dry run (`skills-apply` with `dryRun`) says which items still have work to do.
import { readWorkspaceInstructions } from '../workspace-kit/workspace-instructions'
import type { WorkspaceInstructionsConfig } from '../workspace-kit/workspace-instructions-config'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../workspace-kit/workspace-managed-blocks'
import { skillWorkFor } from './workspace-setup-skills-draft'
import {
  skillWorkKey,
  type WorkspaceSetupSkillOutcome,
  type WorkspaceSetupSkillWork
} from './workspace-setup-skills-types'
import type {
  WorkspaceSetupApplyTask,
  WorkspaceSetupPlanInput,
  WorkspaceSetupPlanProblem
} from './workspace-setup-plan-types'
import type { WorkspaceSetupHostFacts } from './workspace-setup-host-ops'

export const SKILL_TASK_ID_PREFIX = 'skills-'

/** The config the saved `.workspace/instructions.md` holds now, for the removal of links an earlier setup made. */
export function savedInstructionsConfig(
  facts: Pick<WorkspaceSetupHostFacts, 'files'>
): WorkspaceInstructionsConfig | null {
  const text = facts.files[WORKSPACE_INSTRUCTIONS_PATH]?.text
  const read = text ? readWorkspaceInstructions(text) : null
  return read?.ok ? read.config : null
}

/** What `skills-apply` must be asked (also as a dry run); null when the draft has nothing to copy or link. */
export function skillsHostRequest(
  config: WorkspaceInstructionsConfig,
  facts: Pick<WorkspaceSetupHostFacts, 'files'>
): { repos: string[]; items: WorkspaceSetupSkillWork[] } | null {
  const work = skillWorkFor(config, savedInstructionsConfig(facts))
  return work.items.length > 0 ? work : null
}

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`

function itemsLabel(items: readonly WorkspaceSetupSkillWork[]): string {
  const skills = items.filter((item) => item.kind === 'skill').length
  const agents = items.length - skills
  return [
    ...(skills > 0 ? [plural(skills, 'skill', 'skills')] : []),
    ...(agents > 0 ? [plural(agents, 'subagent', 'subagents')] : [])
  ].join(' and ')
}

type Group = {
  id: string
  kind: WorkspaceSetupApplyTask['kind']
  label: string
  items: WorkspaceSetupSkillWork[]
}

function groupsOf(items: readonly WorkspaceSetupSkillWork[]): Group[] {
  const groups: Group[] = []
  const copies = items.filter((item) => item.action === 'copy')
  if (copies.length > 0) {
    groups.push({
      id: `${SKILL_TASK_ID_PREFIX}copy`,
      kind: 'create',
      label: `Copy ${itemsLabel(copies)} to the root`,
      items: copies
    })
  }
  const repos = [...new Set(items.flatMap((item) => (item.action === 'link' ? [item.repo] : [])))]
  for (const repo of repos) {
    const links = items.filter((item) => item.action === 'link' && item.repo === repo)
    groups.push({
      id: `${SKILL_TASK_ID_PREFIX}link:${repo}`,
      kind: 'create',
      label: `Link ${itemsLabel(links)} from ${repo}`,
      items: links
    })
  }
  const removals = items.filter((item) => item.action === 'unlink')
  if (removals.length > 0) {
    groups.push({
      id: `${SKILL_TASK_ID_PREFIX}unlink`,
      kind: 'delete',
      label: `Remove ${plural(removals.length, 'link', 'links')} that are no longer used`,
      items: removals
    })
  }
  return groups
}

/** Rows for the copies, the links per repo, and the stale links; blocking problems for a secret in a copy. */
export function skillTasks(
  input: WorkspaceSetupPlanInput,
  config: WorkspaceInstructionsConfig,
  problems: WorkspaceSetupPlanProblem[]
): WorkspaceSetupApplyTask[] {
  const request = skillsHostRequest(config, input.facts)
  if (!request) {
    return []
  }
  const answered = input.facts.skills
  if (!input.facts.skillsApply && input.host.supported) {
    problems.push({
      field: 'host',
      message:
        'Aurox on this workspace’s host is too old to copy or link skills. Update Aurox there.'
    })
  }
  const outcomes = new Map<string, WorkspaceSetupSkillOutcome>(
    (answered?.outcomes ?? []).map((outcome) => [outcome.key, outcome])
  )
  for (const item of request.items) {
    const reason = outcomes.get(skillWorkKey(item))?.reason
    if (item.action === 'copy' && reason?.startsWith('Looks like a secret in ')) {
      problems.push({
        field: `skills.secret.${item.kind}:${item.name}`,
        message: `${item.name}: ${reason}`
      })
    }
  }
  return groupsOf(request.items).map((group) => ({
    id: group.id,
    kind: group.kind,
    label: group.label,
    target: '.claude',
    op: { type: 'skills', repos: request.repos, items: group.items },
    preview: null,
    changed:
      answered === undefined ||
      group.items.some((item) => {
        const status = outcomes.get(skillWorkKey(item))?.status
        return status === undefined || status === 'pending' || status === 'skipped'
      }),
    error: null,
    skippable: true
  }))
}
