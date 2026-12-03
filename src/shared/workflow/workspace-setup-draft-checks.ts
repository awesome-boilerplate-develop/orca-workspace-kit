// Draft validation for the Apply plan: every path stays in the root and out of child repos (case-folded).
import { cloneBranchError } from '../git/clone/clone-target-check'
import type { WorkspaceRuleLink } from '../workspace-kit/workspace-instructions-body'
import type { WorkspaceTeamDocs } from '../workspace-kit/workspace-instructions-config'
import {
  isTeamDocsEmpty,
  validateWorkspaceInstructionsConfig,
  WORKSPACE_ROOT_REPO_PATH
} from '../workspace-kit/workspace-instructions-config'
import {
  foldWorkspacePath,
  ruleFileError,
  workspaceRepoFolderError
} from '../workspace-kit/workspace-repo-folder'
import {
  externalFolderPathError,
  sameCloneOrigin,
  sharedCloneError,
  workspaceCloneUrlError,
  workspaceRelativePathError
} from '../workspace-kit/workspace-relative-path'
import { parsePastedCloneLines } from './workspace-setup-clone-paste'
import type { WorkspaceSetupDraft, WorkspaceSetupRuleFile } from './workspace-setup-draft'
import { includedDraftRepos, workspaceConfigFromDraft } from './workspace-setup-draft'
import type { WorkspaceSetupPlanProblem } from './workspace-setup-plan-types'
import { relativeLinkMoveProblems } from './workspace-setup-saved-rules'
import { ruleTableOutputs, ruleTableProblems } from './workspace-setup-rule-outputs'

function cloneRequestError(clone: { url: string; branch: string | null }): string | null {
  return workspaceCloneUrlError(clone.url) ?? (clone.branch ? cloneBranchError(clone.branch) : null)
}

export type WorkspaceSetupCloneTarget = { path: string; url: string; branch: string | null }

/** A team docs clone and the docs entry (`docs.team`, `docs.repos.<path>`) that asked for it. */
export type WorkspaceTeamDocsCloneTarget = WorkspaceSetupCloneTarget & { field: string }

export type DraftChecks = {
  problems: WorkspaceSetupPlanProblem[]
  repoPaths: string[]
  /** Team docs cloned from a URL into their own folders (3.6), checked like any repo clone; whole workspace first. */
  teamClones: WorkspaceTeamDocsCloneTarget[]
}

/**
 * Rule files Apply writes: the draft's own and the Rules table's (a table file named like an own one adds its lines
 * there). None while Rules is skipped (proposals stay in the draft for a later visit).
 */
export function activeRuleFiles(draft: WorkspaceSetupDraft): WorkspaceSetupRuleFile[] {
  if (draft.rules.skipped) {
    return []
  }
  const own = [...draft.rules.files]
  const fromTable: WorkspaceSetupRuleFile[] = []
  for (const rule of ruleTableOutputs(draft).files) {
    const at = own.findIndex(
      (mine) => foldWorkspacePath(mine.file) === foldWorkspacePath(rule.file)
    )
    if (at === -1) {
      fromTable.push(rule)
      continue
    }
    const mine = own[at]
    const present = new Set(mine.content.split(/\r?\n/).map((line) => line.trim()))
    const added = rule.content.split('\n').filter((line) => line !== '' && !present.has(line))
    if (added.length > 0) {
      const base =
        mine.content === '' || mine.content.endsWith('\n') ? mine.content : `${mine.content}\n`
      own[at] = { ...mine, content: `${base}${added.join('\n')}\n` }
    }
  }
  return [...own, ...fromTable]
}

/**
 * Draft-only problems, each addressed to the field it belongs to (`repos`, `repos.<path>`, `repos.paste`,
 * `docs.team.<field>`, `docs.repos.<path>.<field>`, `rules.<file>`, `config`). The wizard gates Continue and marks fields with these; the plan adds
 * the host's problems on top.
 */
export function checkDraft(
  draft: WorkspaceSetupDraft,
  saved: WorkspaceSetupDraft | null = null
): DraftChecks {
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
  // A repo already in the saved file at this exact path was admitted before: only new, renamed or cloned rows are checked for overlap.
  const savedPaths = new Set(saved ? includedDraftRepos(saved).map((repo) => repo.path) : [])
  for (const repo of draft.kind === 'multi-repo' ? repos : []) {
    // One repository cloned twice is a renamed row the plan re-added, never two useful copies.
    const twin = repo.clone
      ? cloneUrls.find((other) => sameCloneOrigin(other.url, repo.clone?.url ?? ''))
      : undefined
    const error =
      workspaceRepoFolderError(
        repo.path,
        !repo.clone && savedPaths.has(repo.path) ? [] : repoPaths
      ) ??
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
  if (draft.kind === 'multi-repo') {
    if (draft.pendingCloneUrls.trim() !== '') {
      const { rows, rejected } = parsePastedCloneLines(
        draft.pendingCloneUrls,
        draft.repos.map((repo) => repo.path)
      )
      for (const entry of rejected) {
        problems.push({ field: 'repos.paste', message: entry.message })
      }
      if (rows.length > 0) {
        problems.push({
          field: 'repos.paste',
          message: 'Add the pasted clone URLs, or clear them.'
        })
      }
    }
    if (repos.length === 0) {
      problems.push({
        field: 'repos',
        message: 'Add at least one repository: paste clone URLs, or Rescan the folder.'
      })
    }
  }
  const teamClones = checkTeamDocs(draft, repoPaths, problems)
  const ruleFiles = new Set<string>()
  for (const rule of activeRuleFiles(draft)) {
    const error =
      ruleFileError(rule.file) ??
      (ruleFiles.has(foldWorkspacePath(rule.file)) ? 'listed twice' : null)
    ruleFiles.add(foldWorkspacePath(rule.file))
    if (error) {
      problems.push({ field: `rules.${rule.file}`, message: `${rule.file}: ${error}` })
    }
  }
  if (!draft.rules.skipped) {
    problems.push(...ruleTableProblems(ruleTableOutputs(draft)), ...relativeLinkMoveProblems(draft))
  }
  // The config check repeats the path rules above; it only speaks when nothing more specific did.
  if (problems.length === 0) {
    const config = validateWorkspaceInstructionsConfig(workspaceConfigFromDraft(draft))
    if (!config.ok) {
      problems.push({ field: 'config', message: config.detail })
    }
  }
  return { problems, repoPaths, teamClones }
}

/** The `docs.team` field prefix of the whole-workspace docs; a repository's docs use {@link repoDocsField}. */
export const TEAM_DOCS_FIELD = 'docs.team'
export const repoDocsField = (path: string): string => `docs.repos.${path}`

/** Every team docs entry of the draft with the problem-field prefix it reports under; blank forms are no entry. */
export function draftTeamDocsEntries(
  draft: WorkspaceSetupDraft
): { field: string; docs: WorkspaceTeamDocs; repoPath: string | null }[] {
  const whole = draft.docs.team
  return [
    ...(whole && !isTeamDocsEmpty(whole)
      ? [{ field: TEAM_DOCS_FIELD, docs: whole, repoPath: null }]
      : []),
    ...(draft.kind === 'multi-repo'
      ? includedDraftRepos(draft).flatMap((repo) =>
          repo.docs && !isTeamDocsEmpty(repo.docs)
            ? [{ field: repoDocsField(repo.path), docs: repo.docs, repoPath: repo.path }]
            : []
        )
      : [])
  ]
}

/**
 * 3.6 team docs, per entry and field (`docs.team.<field>`, `docs.repos.<path>.<field>`; field is one of
 * `repo|url|branch|path|folder`). An entry with a URL names a repository the workspace already has (a listed repo
 * folder) or one to clone; one without names a listed repo. Folders and external folders are only checked.
 * Returns the clones to run: one per folder, entries naming the same repository and branch share it.
 */
function checkTeamDocs(
  draft: WorkspaceSetupDraft,
  repoPaths: readonly string[],
  problems: WorkspaceSetupPlanProblem[]
): WorkspaceTeamDocsCloneTarget[] {
  const clones: WorkspaceTeamDocsCloneTarget[] = []
  // Folders the member left out are not free: something the member decided against lives there.
  const leftOut = draft.repos.filter((repo) => !repo.included).map((repo) => repo.path)
  for (const entry of draftTeamDocsEntries(draft)) {
    const report = (field: string, message: string | null): void => {
      if (message) {
        problems.push({ field: `${entry.field}.${field}`, message })
      }
    }
    const clone = checkTeamDocsEntry(draft, repoPaths, leftOut, clones, entry.docs, report)
    if (clone) {
      clones.push({ ...clone, field: entry.field })
    }
  }
  return clones
}

function checkTeamDocsEntry(
  draft: WorkspaceSetupDraft,
  repoPaths: readonly string[],
  leftOut: readonly string[],
  planned: readonly WorkspaceSetupCloneTarget[],
  team: WorkspaceTeamDocs,
  report: (field: string, message: string | null) => void
): WorkspaceSetupCloneTarget | null {
  if (!('repo' in team)) {
    if ('folder' in team) {
      report('folder', workspaceRelativePathError(team.folder))
    } else {
      report('folder', externalFolderPathError(team.externalFolder))
    }
    return null
  }
  if (team.branch !== undefined) {
    report('branch', cloneBranchError(team.branch))
  }
  if (team.path !== undefined) {
    report('path', workspaceRelativePathError(team.path))
  }
  const url = team.url?.trim() ?? ''
  if (url === '') {
    if (team.repo.trim() === '') {
      report('url', 'Add the repository URL.')
      return null
    }
    const listed =
      draft.kind === 'single-repo'
        ? team.repo === WORKSPACE_ROOT_REPO_PATH
        : repoPaths.some((path) => foldWorkspacePath(path) === foldWorkspacePath(team.repo))
    report(
      'repo',
      listed ? null : `${team.repo} is no longer in the repository list; choose another.`
    )
    return null
  }
  if (draft.kind === 'single-repo' && team.repo === WORKSPACE_ROOT_REPO_PATH) {
    // The repository's own URL: the docs live in the repository itself.
    report('url', workspaceCloneUrlError(url))
    return null
  }
  if (!team.repo) {
    report('url', workspaceCloneUrlError(url))
    report('repo', 'Name the folder the docs are cloned into.')
    return null
  }
  // Docs that live in a repo row come with that row's clone (or folder on disk), so both name one repository.
  const row = includedDraftRepos(draft).find(
    (repo) =>
      repoPaths.includes(repo.path) && foldWorkspacePath(repo.path) === foldWorkspacePath(team.repo)
  )
  if (row) {
    const conflict = row.clone
      ? sharedCloneError(row.clone, { url, branch: team.branch })
      : row.remoteUrl !== null && !sameCloneOrigin(row.remoteUrl, url)
        ? 'has another remote'
        : null
    if (conflict) {
      report('url', `${row.path} ${conflict}`)
    }
    return null
  }
  const branch = team.branch ?? null
  // Another entry clones into this folder: the same repository and branch share that clone, anything else collides.
  const sibling = planned.find(
    (clone) => foldWorkspacePath(clone.path) === foldWorkspacePath(team.repo)
  )
  if (sibling) {
    const conflict = sharedCloneError(sibling, { url, branch })
    report('url', conflict ? `${sibling.path} ${conflict}` : workspaceCloneUrlError(url))
    return null
  }
  const urlError = workspaceCloneUrlError(url)
  // `.git/info/exclude` takes no escapes, so a glob character in the folder would widen what it hides.
  const folder =
    (draft.kind === 'single-repo' && /[*?[\]]/.test(team.repo)
      ? 'a folder name cannot contain * ? [ or ]'
      : null) ??
    workspaceRepoFolderError(team.repo, [
      ...repoPaths,
      ...leftOut,
      ...planned.map((clone) => clone.path)
    ])
  report('url', urlError)
  report('repo', folder ? `${team.repo}: ${folder}` : null)
  return urlError || folder || (branch && cloneBranchError(branch))
    ? null
    : { path: team.repo, url, branch }
}

export function rulesForBody(
  draft: WorkspaceSetupDraft,
  existing: readonly WorkspaceRuleLink[],
  /** Folded names of saved rule files Apply deletes: their link leaves the instructions. */
  deleted: ReadonlySet<string> = new Set()
): WorkspaceRuleLink[] {
  // Existing files keep their exact names: two that differ only by case stay two links, as they are on disk.
  const byFile = new Map(
    existing
      .filter((rule) => !deleted.has(foldWorkspacePath(rule.file)))
      .map((rule) => [rule.file, rule])
  )
  for (const rule of activeRuleFiles(draft)) {
    // Lines added to a file already there leave its `when` as it is.
    if (!ruleFileError(rule.file) && !(rule.addLines && byFile.has(rule.file))) {
      byFile.set(rule.file, { file: rule.file, when: rule.when })
    }
  }
  return [...byFile.values()].sort((a, b) => a.file.localeCompare(b.file))
}
