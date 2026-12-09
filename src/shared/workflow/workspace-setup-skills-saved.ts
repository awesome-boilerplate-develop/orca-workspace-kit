import type { WorkspaceInstructionsConfig } from '../workspace-kit/workspace-instructions-config'
import type { WorkspaceSetupSkillsDraft } from './workspace-setup-skills-draft'

/** The saved `skills` as decisions the rerun keeps as they are (the member's, until they change them). */
export function savedSkillsDraft(config: WorkspaceInstructionsConfig): WorkspaceSetupSkillsDraft {
  const decisions: WorkspaceSetupSkillsDraft['decisions'] = []
  for (const entry of config.skills?.copied ?? []) {
    decisions.push({
      kind: entry.kind,
      name: entry.name,
      type: 'shared',
      repos: [entry.from],
      from: entry.from,
      memberEdited: true
    })
  }
  for (const entry of config.skills?.linked ?? []) {
    const same = decisions.find(
      (d) => d.type === 'repo-specific' && d.kind === entry.kind && d.name === entry.name
    )
    if (same) {
      same.repos.push(entry.repo)
    } else {
      decisions.push({
        kind: entry.kind,
        name: entry.name,
        type: 'repo-specific',
        repos: [entry.repo],
        memberEdited: true
      })
    }
  }
  const prefixes = Object.fromEntries(
    config.repos.flatMap((repo) => (repo.skillPrefix ? [[repo.path, repo.skillPrefix]] : []))
  )
  return {
    skipped: config.skills === null,
    decisions,
    prefixes,
    prefixesSetByMember: Object.keys(prefixes)
  }
}

/** The saved agent lines as the draft holds them, so writing the draft back reproduces them exactly. */
