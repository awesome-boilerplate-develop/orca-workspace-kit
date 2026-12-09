import type { WorkspaceSetupSkillDecision } from './workspace-setup-skills-draft'
import { skillDecisionKey } from './workspace-setup-skills-draft'
import type { WorkspaceSetupSkillFound } from './workspace-setup-skills-types'

/**
 * Subagents Claude Code would load once: two with the same `name` field. A repo-specific subagent clashing with
 * another repo's, or with one of the root's, is flagged (3.6b); the fix is the member's, in the repo.
 */
export function agentNameClashes(
  found: readonly WorkspaceSetupSkillFound[],
  decisions: readonly WorkspaceSetupSkillDecision[],
  rootAgentNames: Iterable<string>
): Map<string, string> {
  const clashes = new Map<string, string>()
  const root = new Set([...rootAgentNames].map((name) => name.toLowerCase()))
  const specific = new Set(
    decisions.filter((d) => d.kind === 'agent' && d.type === 'repo-specific').map(skillDecisionKey)
  )
  const byName = new Map<string, WorkspaceSetupSkillFound[]>()
  for (const item of found) {
    if (item.kind === 'agent' && item.agentName) {
      const key = item.agentName.toLowerCase()
      byName.set(key, [...(byName.get(key) ?? []), item])
    }
  }
  for (const [agentName, items] of byName) {
    const distinct = new Set(items.map((item) => `${item.repo}:${item.name}`))
    const clashesWithRoot = root.has(agentName)
    if (distinct.size < 2 && !clashesWithRoot) {
      continue
    }
    for (const item of items) {
      if (specific.has(skillDecisionKey(item))) {
        clashes.set(skillDecisionKey(item), agentName)
      }
    }
  }
  return clashes
}
