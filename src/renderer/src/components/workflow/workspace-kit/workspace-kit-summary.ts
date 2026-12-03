import type { Translate } from '@/i18n/use-translate'
import type { Repo } from '../../../../../shared/repository/repo-types'
import type { WorkspaceInstructionsConfig } from '../../../../../shared/workspace-kit/workspace-instructions-config'
import { WORKSPACE_ROOT_REPO_PATH } from '../../../../../shared/workspace-kit/workspace-instructions-config'
import { isTuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent-config'
import { TUI_AGENT_DISPLAY_NAMES } from '../../../../../shared/agent-launch/catalog/tui-agent-display-names'
import type { TuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent'

/** The Git line of the Workspace card; `reminder` asks for a backup remote (spec section 4, Workspace). */
export function workspaceGitSummary(
  repo: Pick<Repo, 'kind' | 'gitRemoteIdentity'> | null,
  t: Translate
): { text: string; reminder: string | null } {
  // A folder workspace has no Repo record: Orca does not track Git at its root.
  if (!repo || repo.kind === 'folder') {
    return { text: t('workflow.workspace.gitNone', 'Not a Git repository'), reminder: null }
  }
  const remote = repo.gitRemoteIdentity
  if (remote) {
    return {
      text: t('workflow.workspace.gitRemote', 'Git · {{remote}} {{url}}', {
        remote: remote.remoteName,
        url: remote.remoteUrl
      }),
      reminder: null
    }
  }
  // Undefined: Orca has not probed the remote yet, so it claims none either way.
  if (remote === undefined) {
    return { text: t('workflow.workspace.gitRepository', 'Git repository'), reminder: null }
  }
  return {
    text: t('workflow.workspace.gitNoRemote', 'Git · no remote'),
    reminder: t(
      'workflow.workspace.gitBackupReminder',
      'Nothing backs this workspace up off this computer. Add a remote and push to keep a copy.'
    )
  }
}

/** `inherit` follows Orca's New Agent default, named when it is known. */
export function defaultAgentSummary(
  defaultAgent: string,
  inherited: TuiAgent | null,
  t: Translate
): string {
  if (defaultAgent === 'inherit') {
    return inherited
      ? t('workflow.workspace.agentInheritNamed', "Aurox's default · {{agent}}", {
          agent: TUI_AGENT_DISPLAY_NAMES[inherited]
        })
      : t('workflow.workspace.agentInherit', "Aurox's default")
  }
  return isTuiAgent(defaultAgent) ? TUI_AGENT_DISPLAY_NAMES[defaultAgent] : defaultAgent
}

export type WorkspaceRepoEntry = { path: string; present: boolean }

type RepoPresence = Readonly<Record<string, 'present' | 'missing' | 'unavailable'>>
export type WorkspaceRoleGroup = { role: string | null; repos: WorkspaceRepoEntry[] }

/** Repos under each role in the config's role order; a repo with several roles shows under each, one without under null. */
export function groupReposByRole(
  config: Pick<WorkspaceInstructionsConfig, 'roles' | 'repos'>,
  repoPresence: RepoPresence
): WorkspaceRoleGroup[] {
  const roles = [...config.roles]
  for (const repo of config.repos) {
    for (const role of repo.roles) {
      if (!roles.includes(role)) {
        roles.push(role)
      }
    }
  }
  const entry = (path: string): WorkspaceRepoEntry => ({
    path,
    present: repoIsPresent(path, repoPresence)
  })
  const groups: WorkspaceRoleGroup[] = roles
    .map((role) => ({
      role,
      repos: config.repos.filter((repo) => repo.roles.includes(role)).map((r) => entry(r.path))
    }))
    .filter((group) => group.repos.length > 0)
  const unassigned = config.repos.filter((repo) => repo.roles.length === 0)
  if (unassigned.length > 0) {
    groups.push({ role: null, repos: unassigned.map((repo) => entry(repo.path)) })
  }
  return groups
}

/** Only a folder the host reported missing counts as not cloned; an unanswered check proves nothing. */
export function repoIsPresent(path: string, repoPresence: RepoPresence): boolean {
  return path === WORKSPACE_ROOT_REPO_PATH || repoPresence[path] !== 'missing'
}

/** Team docs as one line: where they come from, or null when skipped. */
export function teamDocsSummary(config: Pick<WorkspaceInstructionsConfig, 'docs'>): string | null {
  const team = config.docs.team
  if (!team) {
    return null
  }
  if ('externalFolder' in team) {
    return team.externalFolder
  }
  if ('folder' in team) {
    return team.folder
  }
  const location = team.path ? `${team.repo}/${team.path}` : team.repo
  return team.branch ? `${location} @ ${team.branch}` : location
}
