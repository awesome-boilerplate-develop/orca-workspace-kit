// Draft validation for the Apply plan: every path stays in the root and out of child repos. Comparisons are case-folded
// (the pure builder cannot know whether the host's file system is case-sensitive, and macOS/Windows are not).
import { cloneBranchError } from '../git/clone/clone-target-check'
import type { WorkspaceRuleLink } from '../workspace-kit/workspace-instructions-body'
import {
  validateWorkspaceInstructionsConfig,
  WORKSPACE_ROOT_REPO_PATH
} from '../workspace-kit/workspace-instructions-config'
import {
  AGENTS_MD_FILE,
  CLAUDE_MEMORY_FILES,
  GITIGNORE_FILE,
  PERSONAL_DOCS_DIR,
  WORKSPACE_DIR
} from '../workspace-kit/workspace-managed-blocks'
import {
  workspaceCloneUrlError,
  workspaceRelativePathError
} from '../workspace-kit/workspace-relative-path'
import type { WorkspaceSetupDraft } from './workspace-setup-draft'
import { includedDraftRepos, workspaceConfigFromDraft } from './workspace-setup-draft'
import type { WorkspaceSetupPlanProblem } from './workspace-setup-plan-types'

/** Root entries Orca owns; no repo or clone may live there, or setup would write into it. */
const RESERVED_ROOT_ENTRIES = [
  WORKSPACE_DIR,
  PERSONAL_DOCS_DIR,
  AGENTS_MD_FILE,
  GITIGNORE_FILE,
  '.git',
  ...CLAUDE_MEMORY_FILES
].map((entry) => entry.toLowerCase())

const fold = (path: string): string => path.toLowerCase()

export function ruleFileError(file: string): string | null {
  if (file.includes('/')) {
    return 'rule files sit directly in .workspace/rules/'
  }
  if (!file.toLowerCase().endsWith('.md')) {
    return 'rule files end in .md'
  }
  return workspaceRelativePathError(file)
}

function isInsideOrEqual(parent: string, path: string): boolean {
  const folded = fold(path)
  const base = fold(parent)
  return folded === base || folded.startsWith(`${base}/`)
}

/** Why a folder cannot hold a repo or clone: an unsafe path, a `.git` segment, Orca's own entries, or an overlap. */
function folderError(path: string, taken: readonly string[]): string | null {
  if (path === WORKSPACE_ROOT_REPO_PATH) {
    return 'a multi-repo workspace lists its repos by folder'
  }
  const error = workspaceRelativePathError(path)
  if (error) {
    return error
  }
  if (path.split('/').some((segment) => fold(segment) === '.git')) {
    return 'nothing may live inside .git'
  }
  const reserved = RESERVED_ROOT_ENTRIES.find(
    (entry) => isInsideOrEqual(entry, path) || isInsideOrEqual(path, entry)
  )
  if (reserved) {
    return `${reserved} is Orca's`
  }
  const overlap = taken.find(
    (other) => isInsideOrEqual(other, path) || isInsideOrEqual(path, other)
  )
  return overlap ? `overlaps ${overlap}` : null
}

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
  for (const repo of draft.kind === 'multi-repo' ? repos : []) {
    const error =
      folderError(repo.path, repoPaths) ?? (repo.clone ? cloneRequestError(repo.clone) : null)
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
      ruleFileError(rule.file) ?? (ruleFiles.has(fold(rule.file)) ? 'listed twice' : null)
    ruleFiles.add(fold(rule.file))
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
  // Docs that live in a repo row are cloned (or already present) with that row.
  if (repoPaths.some((path) => fold(path) === fold(team.repo))) {
    return null
  }
  const branch = team.branch ?? null
  const error = folderError(team.repo, repoPaths) ?? cloneRequestError({ url: team.url, branch })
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
  const byFile = new Map(existing.map((rule) => [fold(rule.file), rule]))
  for (const rule of draft.rules.files) {
    if (!ruleFileError(rule.file)) {
      byFile.set(fold(rule.file), { file: rule.file, when: rule.when })
    }
  }
  return [...byFile.values()].sort((a, b) => a.file.localeCompare(b.file))
}
