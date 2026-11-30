// Draft validation for the Apply plan: every path stays in the root and out of child repos (case-folded).
import { cloneBranchError } from '../git/clone/clone-target-check'
import type { WorkspaceRuleLink } from '../workspace-kit/workspace-instructions-body'
import {
  validateWorkspaceInstructionsConfig,
  WORKSPACE_ROOT_REPO_PATH
} from '../workspace-kit/workspace-instructions-config'
import {
  foldWorkspacePath,
  ruleFileError,
  workspaceRepoFolderError
} from '../workspace-kit/workspace-repo-folder'
import {
  sameCloneOrigin,
  sharedCloneError,
  workspaceCloneUrlError
} from '../workspace-kit/workspace-relative-path'
import type { WorkspaceSetupDraft } from './workspace-setup-draft'
import { includedDraftRepos, workspaceConfigFromDraft } from './workspace-setup-draft'
import type { WorkspaceSetupPlanProblem } from './workspace-setup-plan-types'

function cloneRequestError(clone: { url: string; branch: string | null }): string | null {
  return workspaceCloneUrlError(clone.url) ?? (clone.branch ? cloneBranchError(clone.branch) : null)
}

export type WorkspaceSetupCloneTarget = { path: string; url: string; branch: string | null }

export type DraftChecks = {
  problems: WorkspaceSetupPlanProblem[]
  repoPaths: string[]
  /** Team docs cloned from a URL into its own folder (3.6), checked like any repo clone. */
  teamClone: WorkspaceSetupCloneTarget | null
}

export function checkDraft(draft: WorkspaceSetupDraft): DraftChecks {
  const problems: WorkspaceSetupPlanProblem[] = []
  const repoPaths: string[] = []
  const repos = includedDraftRepos(draft)
  if (draft.kind === 'single-repo') {
    if (repos.length !== 1 || repos[0].path !== WORKSPACE_ROOT_REPO_PATH) {
      problems.push({
        field: 'repos',
        message: 'A single-repo workspace has exactly one repo, the root.'
      })
    }
  }
  const cloneUrls: { path: string; url: string }[] = []
  for (const repo of draft.kind === 'multi-repo' ? repos : []) {
    // One repository cloned twice is a renamed row the plan re-added, never two useful copies.
    const twin = repo.clone
      ? cloneUrls.find((other) => sameCloneOrigin(other.url, repo.clone?.url ?? ''))
      : undefined
    const error =
      workspaceRepoFolderError(repo.path, repoPaths) ??
      (repo.clone ? cloneRequestError(repo.clone) : null) ??
      (twin ? `${twin.path} already clones this repository` : null)
    if (repo.clone && !twin) {
      cloneUrls.push({ path: repo.path, url: repo.clone.url })
    }
    if (error) {
      problems.push({ field: `repos.${repo.path}`, message: `${repo.path}: ${error}` })
      continue
    }
    repoPaths.push(repo.path)
  }
  const teamClone = checkTeamDocsClone(draft, repoPaths, problems)
  const ruleFiles = new Set<string>()
  for (const rule of draft.rules.files) {
    const error =
      ruleFileError(rule.file) ??
      (ruleFiles.has(foldWorkspacePath(rule.file)) ? 'listed twice' : null)
    ruleFiles.add(foldWorkspacePath(rule.file))
    if (error) {
      problems.push({ field: `rules.${rule.file}`, message: `${rule.file}: ${error}` })
    }
  }
  const config = validateWorkspaceInstructionsConfig(workspaceConfigFromDraft(draft))
  if (!config.ok) {
    problems.push({ field: 'config', message: config.detail })
  }
  return { problems, repoPaths, teamClone }
}

/** Only "Clone from URL" schedules a clone; a URL left on a workspace-repo or local-folder choice is ignored. */
function checkTeamDocsClone(
  draft: WorkspaceSetupDraft,
  repoPaths: readonly string[],
  problems: WorkspaceSetupPlanProblem[]
): WorkspaceSetupCloneTarget | null {
  const team = draft.docs.team
  if (draft.docs.teamSource !== 'clone-url' || !team || !('repo' in team)) {
    return null
  }
  if (draft.kind !== 'multi-repo') {
    problems.push({
      field: 'docs.team',
      message: 'A single-repo workspace cannot clone team docs into the team repository.'
    })
    return null
  }
  if (!team.url) {
    problems.push({ field: 'docs.team', message: 'Add the team docs clone URL.' })
    return null
  }
  // Docs that live in a repo row come with that row's clone (or folder on disk), so both name one repository.
  const row = includedDraftRepos(draft).find(
    (repo) =>
      repoPaths.includes(repo.path) && foldWorkspacePath(repo.path) === foldWorkspacePath(team.repo)
  )
  if (row) {
    const conflict = row.clone
      ? sharedCloneError(row.clone, { url: team.url, branch: team.branch })
      : row.remoteUrl !== null && !sameCloneOrigin(row.remoteUrl, team.url)
        ? 'has another remote'
        : null
    if (conflict) {
      problems.push({ field: 'docs.team', message: `${row.path} ${conflict}` })
    }
    return null
  }
  const branch = team.branch ?? null
  // Folders the member left out are not free: something the member decided against lives there.
  const leftOut = draft.repos.filter((repo) => !repo.included).map((repo) => repo.path)
  const error =
    workspaceRepoFolderError(team.repo, [...repoPaths, ...leftOut]) ??
    cloneRequestError({ url: team.url, branch })
  if (error) {
    problems.push({ field: 'docs.team', message: `${team.repo}: ${error}` })
    return null
  }
  return { path: team.repo, url: team.url, branch }
}

export function rulesForBody(
  draft: WorkspaceSetupDraft,
  existing: readonly WorkspaceRuleLink[]
): WorkspaceRuleLink[] {
  const byFile = new Map(existing.map((rule) => [foldWorkspacePath(rule.file), rule]))
  for (const rule of draft.rules.files) {
    if (!ruleFileError(rule.file)) {
      byFile.set(foldWorkspacePath(rule.file), { file: rule.file, when: rule.when })
    }
  }
  return [...byFile.values()].sort((a, b) => a.file.localeCompare(b.file))
}
