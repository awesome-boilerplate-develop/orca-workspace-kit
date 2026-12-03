import type { Repo } from './repo-types'

export type RepoRelocateError =
  | 'not-local'
  | 'not-absolute'
  | 'old-path-exists'
  | 'old-path-unavailable'
  | 'live-sessions'
  | 'not-directory'
  | 'not-git-repository'
  | 'not-git-root'
  | 'linked-worktree'
  | 'has-linked-worktrees'
  | 'already-registered'
  | 'has-registered-children'
  | 'git-unavailable'

export type RelocateChildProblem =
  | 'missing'
  | 'not-a-repository'
  | 'different-repository'
  | 'has-linked-worktrees'

/** One registered child repo checked at the same relative path in the new folder; `problem` null means it moves along. */
export type RelocateChild = {
  repoId: string
  name: string
  relativePath: string
  problem: RelocateChildProblem | null
}

/** `repos:relocate`: the project now at its new path, or why the folder was refused (nothing changed then). */
export type RepoRelocateResult =
  | { repo: Repo; previousPath: string }
  /** Registered child repos exist: nothing changed; the caller confirms (all present) or shows what is missing. */
  | { plan: { path: string; children: RelocateChild[] } }
  | { error: RepoRelocateError; message?: string }

/** `repos:inspectFolder`: how + should register a local folder, from Git's own answer on this host. */
export type WorkspaceFolderInspection =
  | { kind: 'git-root'; existingRepoId: string | null }
  | { kind: 'inside-git-repo'; existingRepoId: string | null }
  | { kind: 'plain-folder'; existingRepoId: string | null }
  | { kind: 'not-directory' }
  | { kind: 'unavailable'; message: string | null }
