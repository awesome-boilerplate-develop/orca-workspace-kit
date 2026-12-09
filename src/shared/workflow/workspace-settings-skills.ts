// The Skills & subagents step inside the settings page's change tracking (3.6b).
import type { WorkspaceSetupDraft } from './workspace-setup-draft'
import { workspaceConfigFromDraft } from './workspace-setup-draft'
import { SKILL_TASK_ID_PREFIX } from './workspace-setup-skill-tasks'

/** Stands for every Skills & subagents row (`skills-copy`, `skills-link:<repo>`, `skills-unlink`). */
export const SKILL_ROWS = 'skills*'

export function skillsSetting(draft: WorkspaceSetupDraft): unknown {
  const config = workspaceConfigFromDraft(draft)
  return { skills: config.skills, prefixes: config.repos.map((repo) => repo.skillPrefix ?? null) }
}

export function isSkillTaskId(id: string): boolean {
  return id.startsWith(SKILL_TASK_ID_PREFIX)
}

/** `mine`'s skills answers (or none) on top of `next`. */
export function withSkillsSetting(
  next: WorkspaceSetupDraft,
  mine: WorkspaceSetupDraft
): WorkspaceSetupDraft {
  const { skills: _theirs, ...rest } = next
  return mine.skills ? { ...rest, skills: mine.skills } : rest
}
