// 3.5 Rules reads team docs: the Docs draft's team docs as sources the Rules agent may read now or only link to
// (cloned on Apply), and doc links into team docs the member later removed. Pure; host facts come in as path states.
import type { WorkspaceTeamDocs } from '../workspace-kit/workspace-instructions-config'
import { WORKSPACE_ROOT_REPO_PATH } from '../workspace-kit/workspace-instructions-config'
import { parseWorkspaceDocTarget } from '../workspace-kit/workspace-instructions-body'
import { foldWorkspacePath } from '../workspace-kit/workspace-repo-folder'
import type { WorkspaceSetupDraft, WorkspaceSetupRuleDecision } from './workspace-setup-draft'
import { includedDraftRepos } from './workspace-setup-draft'
import type { WorkspaceSetupPlanProblem } from './workspace-setup-plan-types'
import { draftTeamDocsEntries } from './workspace-setup-team-docs-entries'
import type { WorkspaceSetupPathState } from './workspace-setup-host-ops'

/**
 * `readable`: on the host now. `after-apply`: a repository cloned on Apply. `missing`: a folder the host does not
 * have. `checking`: the host has not answered for it yet.
 */
export type RulesTeamDocsStatus = 'readable' | 'after-apply' | 'missing' | 'checking'

export type RulesTeamDocsSource = {
  /** The repository the docs belong to; null for the whole workspace. */
  repoPath: string | null
  kind: 'folder' | 'external-folder' | 'repository'
  /** Root-relative (`/` separators) or, for an external folder, the absolute path doc links use. */
  linkPath: string
  /** The repository URL of a `repository` source, when one was typed. */
  url: string | null
  status: RulesTeamDocsStatus
}

function slashes(path: string): string {
  return path
    .trim()
    .replace(/\\/g, '/')
    .replace(/^(\.\/)+/, '')
    .replace(/\/+$/, '')
}

function repoLinkPath(docs: Extract<WorkspaceTeamDocs, { repo: string }>): string {
  const parts = [docs.repo, docs.path ?? ''].map(slashes)
  const joined = parts.filter((part) => part !== '' && part !== WORKSPACE_ROOT_REPO_PATH).join('/')
  return joined === '' ? WORKSPACE_ROOT_REPO_PATH : joined
}

/** Where one entry's docs are for links, and which root-relative folders tell whether they are there. */
function entryShape(docs: WorkspaceTeamDocs): {
  kind: RulesTeamDocsSource['kind']
  linkPath: string
  url: string | null
  /** The repository folder of a `repository` source (`.` for the root). */
  repoFolder: string | null
} {
  if ('folder' in docs) {
    return { kind: 'folder', linkPath: slashes(docs.folder), url: null, repoFolder: null }
  }
  if ('externalFolder' in docs) {
    return {
      kind: 'external-folder',
      linkPath: docs.externalFolder.trim().replace(/[\\/]+$/, ''),
      url: null,
      repoFolder: null
    }
  }
  const url = docs.url?.trim() ? docs.url.trim() : null
  return { kind: 'repository', linkPath: repoLinkPath(docs), url, repoFolder: slashes(docs.repo) }
}

const isFolder = (state: WorkspaceSetupPathState | undefined): boolean =>
  state === 'directory' || state === 'git-repo'

/** The link path of every team docs entry the draft holds (whole workspace first). */
export function teamDocsLinkPaths(draft: WorkspaceSetupDraft): string[] {
  return draftTeamDocsEntries(draft).map((entry) => entryShape(entry.docs).linkPath)
}

/**
 * The paths whose host state decides the sources: root-relative folders (a repository source's own folder and its
 * docs folder) and external folders as written. The host answers each with a path state.
 */
export function teamDocsHostPaths(draft: WorkspaceSetupDraft): {
  relative: string[]
  external: string[]
} {
  const relative = new Set<string>()
  const external = new Set<string>()
  for (const entry of draftTeamDocsEntries(draft)) {
    const shape = entryShape(entry.docs)
    if (shape.kind === 'external-folder') {
      external.add(shape.linkPath)
      continue
    }
    for (const path of [shape.repoFolder, shape.linkPath]) {
      if (path && path !== WORKSPACE_ROOT_REPO_PATH) {
        relative.add(path)
      }
    }
  }
  return { relative: [...relative], external: [...external] }
}

function sourceStatus(
  shape: ReturnType<typeof entryShape>,
  states: Readonly<Record<string, WorkspaceSetupPathState>> | null,
  clonedRepos: ReadonlySet<string>
): RulesTeamDocsStatus {
  const stateOf = (path: string): WorkspaceSetupPathState | undefined =>
    path === WORKSPACE_ROOT_REPO_PATH ? 'directory' : states?.[path]
  if (shape.repoFolder !== null) {
    const repo = stateOf(shape.repoFolder)
    if (repo === undefined) {
      return 'checking'
    }
    // A repository folder that is not there yet is the clone Apply makes.
    if (!isFolder(repo)) {
      const cloned = shape.url !== null || clonedRepos.has(foldWorkspacePath(shape.repoFolder))
      return cloned && repo === 'missing' ? 'after-apply' : 'missing'
    }
  }
  const docs = stateOf(shape.linkPath)
  return docs === undefined ? 'checking' : isFolder(docs) ? 'readable' : 'missing'
}

/** The Docs draft's team docs as Rules sources; personal docs are never one. `states` null: no host answer yet. */
export function rulesTeamDocsSources(
  draft: WorkspaceSetupDraft,
  states: Readonly<Record<string, WorkspaceSetupPathState>> | null
): RulesTeamDocsSource[] {
  const clonedRepos = new Set(
    includedDraftRepos(draft).flatMap((repo) => (repo.clone ? [foldWorkspacePath(repo.path)] : []))
  )
  return draftTeamDocsEntries(draft).map((entry) => {
    const shape = entryShape(entry.docs)
    return {
      repoPath: entry.repoPath,
      kind: shape.kind,
      linkPath: shape.linkPath,
      url: shape.url,
      status: sourceStatus(shape, states, clonedRepos)
    }
  })
}

/** Whether `path` is `root` or inside it; the workspace root itself never counts as a team docs folder. */
function isUnder(path: string, root: string): boolean {
  if (root === WORKSPACE_ROOT_REPO_PATH || root === '') {
    return false
  }
  const folded = foldWorkspacePath(slashes(path))
  const base = foldWorkspacePath(slashes(root))
  return folded === base || folded.startsWith(`${base}/`)
}

/** The file a doc link points at: its Markdown link target, else the text before ` — ` (backticks dropped). */
export function docLinkTargetPath(title: string): string | null {
  const target = parseWorkspaceDocTarget(title)
  if (target) {
    return 'path' in target ? target.path : null
  }
  const head = title.split(/\s+[—–-]\s+/)[0] ?? ''
  const path = slashes(head.replace(/`/g, ''))
  return path === '' || /\s/.test(path) || /^[a-z][a-z0-9+.-]*:/i.test(path) ? null : path
}

/**
 * The draft with its current team docs remembered as known (leaving Docs, or seeding from the saved settings), so a
 * doc link into one the member removes later reads as broken. Text typed on the way is never remembered.
 */
export function withKnownTeamDocs(draft: WorkspaceSetupDraft): WorkspaceSetupDraft {
  const known = draft.docs.knownTeamDocs ?? []
  const added = teamDocsLinkPaths(draft).filter(
    (path, index, all) =>
      path !== WORKSPACE_ROOT_REPO_PATH &&
      !known.some((other) => foldWorkspacePath(other) === foldWorkspacePath(path)) &&
      all.findIndex((other) => foldWorkspacePath(other) === foldWorkspacePath(path)) === index
  )
  return added.length === 0
    ? draft
    : { ...draft, docs: { ...draft.docs, knownTeamDocs: [...known, ...added].slice(-64) } }
}

/**
 * Written doc links into team docs the member removed in Docs: never deleted for them, shown with Remove link.
 * A link still inside current team docs, or to any other file (README, docs/… of a repository), is not one.
 */
export function brokenTeamDocLinks(draft: WorkspaceSetupDraft): WorkspaceSetupRuleDecision[] {
  const current = teamDocsLinkPaths(draft)
  const removed = (draft.docs.knownTeamDocs ?? []).filter(
    (root) => !current.some((path) => foldWorkspacePath(path) === foldWorkspacePath(root))
  )
  if (draft.rules.skipped || removed.length === 0) {
    return []
  }
  return draft.rules.decisions.filter((row) => {
    if (row.action !== 'doc-link' || row.removed === true || row.included === false) {
      return false
    }
    const path = docLinkTargetPath(row.title)
    return (
      path !== null &&
      removed.some((root) => isUnder(path, root)) &&
      !current.some((root) => isUnder(path, root))
    )
  })
}

/** Review blocks Apply while a broken doc link remains, like any other Rules problem (field `rules.<id>`). */
export function brokenTeamDocLinkProblems(draft: WorkspaceSetupDraft): WorkspaceSetupPlanProblem[] {
  return brokenTeamDocLinks(draft).map((row) => ({
    field: `rules.${row.id}`,
    message: `“${row.title}” links to docs that are no longer in the workspace; remove the link on Rules.`
  }))
}

/** The team docs source a doc link points into, if any (for its after-Apply pill). */
export function teamDocsSourceOfLink(
  title: string,
  sources: readonly RulesTeamDocsSource[]
): RulesTeamDocsSource | null {
  const path = docLinkTargetPath(title)
  return path === null ? null : (sources.find((source) => isUnder(path, source.linkPath)) ?? null)
}
