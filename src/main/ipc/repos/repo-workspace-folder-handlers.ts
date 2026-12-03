import { type BrowserWindow, ipcMain } from 'electron'
import { isAbsolute } from 'node:path'
import type { Store } from '../../persistence/loading-store/store'
import type { Repo } from '../../../shared/repository/repo-types'
import { isFolderRepo } from '../../../shared/repository/repo-kind'
import {
  getRepoRoutingConnectionId,
  LOCAL_EXECUTION_HOST_ID
} from '../../../shared/execution-host/execution-host'
import { isPathInsideOrEqual } from '../../../shared/file-access/cross-platform-path'
import { getRepoIdFromWorktreeId, splitWorktreeId } from '../../../shared/worktree/id'
import {
  getWorktreeIdFromHostIdentity,
  isWorktreeHostIdentity
} from '../../../shared/worktree/host-qualified-identity'
import { parsePtySessionId } from '../../../shared/terminal/pty/lifecycle/pty-session-id-format'
import type {
  RepoRelocateResult,
  WorkspaceFolderInspection
} from '../../../shared/repository/repo-relocation'
import { awaitWindowsHostGitEnvironmentReady } from '../../git/command-runner/host-routing/windows-host-git-environment'
import { listGitWorktreePathsAsync } from '../../git/repositories/discovery/repo-folder-inspection'
import { findProjectAtSameRealPath } from '../../workspaces/catalog/project-realpath-identity'
import {
  inspectFolderGit,
  inspectWorkspaceFolder,
  localRepos,
  samePath,
  statKind
} from '../../workspaces/catalog/workspace-folder-inspection'
import {
  applyRepoMoves,
  planChildRelocation,
  registeredChildRepos,
  type PlannedChild
} from '../../workspaces/catalog/workspace-children-relocation'
import { prepareLocalWorktreeRootForRepo } from '../../workspaces/creation/worktree-root-preparation'
import { invalidateAuthorizedRootsCache } from '../worktrees/removal/registered-worktree-roots-cache'
import { getLocalPtyProvider } from '../pty/provider/registry'
import { notifyReposChanged } from './repos-changed-notification'
import type { WorkspaceGitInitResult } from '../../git/repositories/workspace-git-setup'
import { getLocalGitOptionsForRepo } from '../worktrees/local-worktree-runtime-options'
import {
  assertWslMoveProjectWritable,
  isWslMoveSourceHost
} from '../../persistence/moving-wsl-projects/quiescence/wsl-move-scope-guard'

type WorkspaceFolderStore = Pick<
  Store,
  | 'getRepos'
  | 'updateRepo'
  | 'getSettings'
  | 'getProjects'
  | 'getAllWorktreeMeta'
  | 'migrateWorktreeIdentity'
>

type NotifyWorktreeRenamed = (repoId: string, oldWorktreeId: string, newWorktreeId: string) => void

/** Orca-indexed linked worktrees of this repo registered under its old folder; they would keep pointing at it. */
function hasRegisteredDescendants(store: WorkspaceFolderStore, repo: Repo): boolean {
  return Object.keys(store.getAllWorktreeMeta()).some((key) => {
    const parts = splitWorktreeId(
      isWorktreeHostIdentity(key) ? getWorktreeIdFromHostIdentity(key) : key
    )
    return (
      parts?.repoId === repo.id &&
      !samePath(parts.worktreePath, repo.path) &&
      isPathInsideOrEqual(repo.path, parts.worktreePath)
    )
  })
}

/** This host's PTY inventory: any live terminal or terminal agent owned by the repo, or running in its folder. */
async function hasLiveTerminals(repo: Repo, children: Repo[]): Promise<boolean | null> {
  const repoIds = new Set([repo.id, ...children.map((child) => child.id)])
  try {
    const sessions = await getLocalPtyProvider().listProcesses()
    return sessions.some((session) => {
      const owner = parsePtySessionId(session.id).worktreeId
      return (
        (owner !== null && repoIds.has(getRepoIdFromWorktreeId(owner) ?? '')) ||
        (Boolean(session.cwd) && isPathInsideOrEqual(repo.path, session.cwd))
      )
    })
  } catch {
    return null
  }
}

/**
 * Locate… (spec H3) as one operation: every check, then the path, the root worktree's persisted identity (sessions,
 * metadata, lineage) and the rename event the renderer re-keys from. A refusal changes nothing, and nothing is
 * stopped: a workspace with running sessions is refused instead.
 */
export async function relocateLocalRepo(
  store: WorkspaceFolderStore,
  args: { repoId: string; path: string; moveChildren?: boolean },
  notifyRenamed: NotifyWorktreeRenamed
): Promise<RepoRelocateResult> {
  const repo = localRepos(store).find((row) => row.id === args.repoId)
  if (!repo) {
    return { error: 'not-local' }
  }
  if (!isAbsolute(args.path)) {
    return { error: 'not-absolute' }
  }
  const oldPath = await statKind(repo.path)
  if (oldPath === 'unavailable') {
    return { error: 'old-path-unavailable' }
  }
  if (oldPath !== 'missing') {
    return { error: 'old-path-exists' }
  }
  if (hasRegisteredDescendants(store, repo)) {
    return { error: 'has-registered-children' }
  }
  const registeredChildren = registeredChildRepos(store, repo)
  if ((await hasLiveTerminals(repo, registeredChildren)) !== false) {
    return { error: 'live-sessions' }
  }
  const inspection = await inspectFolderGit(args.path)
  if (inspection.kind === 'unavailable') {
    return {
      error: 'git-unavailable',
      ...(inspection.message ? { message: inspection.message } : {})
    }
  }
  if (inspection.kind === 'not-directory') {
    return { error: 'not-directory' }
  }
  let nextPath = args.path
  if (!isFolderRepo(repo)) {
    if (inspection.kind === 'plain-folder') {
      return { error: 'not-git-repository' }
    }
    if (inspection.kind === 'inside-git-repo') {
      return { error: 'not-git-root' }
    }
    // A linked worktree belongs to its main checkout's project; it is not this project's folder.
    if (inspection.linkedWorktree) {
      return { error: 'linked-worktree' }
    }
    // Linked worktrees anywhere still point at the old admin directory; moving would break them silently.
    const worktrees = await listGitWorktreePathsAsync(args.path)
    if (worktrees === null) {
      return { error: 'git-unavailable' }
    }
    if (worktrees.length > 1) {
      return { error: 'has-linked-worktrees' }
    }
    nextPath = inspection.toplevel
  }
  const others = localRepos(store).filter((row) => row.id !== repo.id)
  if (
    others.some((row) => samePath(row.path, nextPath)) ||
    (await findProjectAtSameRealPath(others, nextPath))
  ) {
    return { error: 'already-registered' }
  }

  let children: PlannedChild[] = []
  if (registeredChildren.length > 0) {
    const planned = await planChildRelocation(store, repo, nextPath)
    if (planned === 'unavailable') {
      return { error: 'git-unavailable' }
    }
    children = planned
    // Nothing is written until every child is confirmed present and the caller agreed to move them.
    if (!args.moveChildren || children.some((child) => child.problem)) {
      return {
        plan: {
          path: nextPath,
          children: children.map(({ repoId, name, relativePath, problem }) => ({
            repoId,
            name,
            relativePath,
            problem
          }))
        }
      }
    }
  }

  const previousPath = repo.path
  const moved = applyRepoMoves(
    store,
    [
      { repo, newPath: nextPath },
      ...children.map(({ repo: child, newPath }) => ({ repo: child, newPath }))
    ],
    notifyRenamed
  )
  if (!moved) {
    return { error: 'not-local' }
  }
  for (const movedRepo of moved) {
    await prepareLocalWorktreeRootForRepo(store, movedRepo)
  }
  return { repo: moved[0], previousPath }
}

export function registerRepoWorkspaceFolderHandlers(
  mainWindow: BrowserWindow,
  store: Store,
  notifyRenamed: NotifyWorktreeRenamed,
  ipc: Pick<typeof ipcMain, 'handle'> = ipcMain
): void {
  ipc.handle(
    'repos:relocate',
    async (
      _event,
      args: { repoId: unknown; path: unknown; moveChildren?: unknown }
    ): Promise<RepoRelocateResult> => {
      if (typeof args?.repoId !== 'string' || typeof args.path !== 'string' || !args.path) {
        return { error: 'not-absolute' }
      }
      if (isWslMoveSourceHost(LOCAL_EXECUTION_HOST_ID)) {
        assertWslMoveProjectWritable(store, { repoId: args.repoId })
      }
      const result = await relocateLocalRepo(
        store,
        { repoId: args.repoId, path: args.path, moveChildren: args.moveChildren === true },
        notifyRenamed
      )
      if ('repo' in result) {
        invalidateAuthorizedRootsCache()
        notifyReposChanged(mainWindow)
      }
      return result
    }
  )
  ipc.handle(
    'repos:initGit',
    async (_event, args: { repoId: unknown }): Promise<WorkspaceGitInitResult> => {
      const repo = localRepos(store).find((row) => row.id === args?.repoId)
      if (!repo || getRepoRoutingConnectionId(repo)) {
        throw new Error('This workspace is not a local project.')
      }
      const { initWorkspaceGitRepository } =
        await import('../../git/repositories/workspace-git-setup')
      await awaitWindowsHostGitEnvironmentReady({ cwd: repo.path })
      return initWorkspaceGitRepository(repo.path, getLocalGitOptionsForRepo(store, repo))
    }
  )
  ipc.handle(
    'repos:workspaceSetupHostOp',
    async (_event, args: { repoId: unknown; expectedRootPath: unknown; op: unknown }) => {
      const repo = localRepos(store).find((row) => row.id === args?.repoId)
      if (!repo || getRepoRoutingConnectionId(repo) || typeof args.expectedRootPath !== 'string') {
        throw new Error('Project Setup runs only on a local or paired-server workspace.')
      }
      const [{ parseWorkspaceSetupHostOp }, { runWorkspaceSetupHostOp }] = await Promise.all([
        import('../../../shared/workflow/workspace-setup-host-ops'),
        import('../../workspaces/setup-apply/workspace-setup-host-ops')
      ])
      await awaitWindowsHostGitEnvironmentReady({ cwd: repo.path })
      return runWorkspaceSetupHostOp(
        repo.path,
        args.expectedRootPath,
        parseWorkspaceSetupHostOp(args.op),
        getLocalGitOptionsForRepo(store, repo)
      )
    }
  )
  ipc.handle(
    'repos:inspectFolder',
    (_event, args: { path: unknown }): Promise<WorkspaceFolderInspection> =>
      typeof args?.path === 'string'
        ? inspectWorkspaceFolder(store, args.path)
        : Promise.resolve({ kind: 'unavailable', message: null })
  )
}
