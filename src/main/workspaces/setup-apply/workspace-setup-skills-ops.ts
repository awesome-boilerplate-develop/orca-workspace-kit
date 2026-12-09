import type { WorkspaceSetupHostOp } from '../../../shared/workflow/workspace-setup-host-ops'
import { applyWorkspaceSkills } from './workspace-setup-skills-apply'
import { scanWorkspaceSkills } from './workspace-setup-skills-scan'

type SkillsOp = Extract<WorkspaceSetupHostOp, { op: 'skills-scan' | 'skills-apply' }>

export function runWorkspaceSkillsOp(root: string, request: SkillsOp) {
  return request.op === 'skills-scan'
    ? scanWorkspaceSkills(root, request.repos)
    : applyWorkspaceSkills(root, request.repos, request.items, request.dryRun === true)
}
