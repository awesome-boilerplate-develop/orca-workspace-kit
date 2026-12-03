import type { RepoHookSettings } from '../../workspace-setup/orca-yaml-hook-types'
export type ProjectGroupCreatedFrom = 'manual' | 'folder-scan' | 'migration'

export type ProjectGroup = {
  id: string
  name: string
  parentPath: string | null
  hookSettings?: RepoHookSettings
  /** SSH target ID for folder-backed groups imported from a remote root. */
  connectionId?: string | null
  /** Renderer-owned host stamp for groups fetched from a runtime environment. */
  executionHostId?: string | null
  parentGroupId: string | null
  createdFrom: ProjectGroupCreatedFrom
  tabOrder: number
  rootProjectOrder?: number
  isCollapsed: boolean
  color: string | null
  createdAt: number
  updatedAt: number
}

export type ProjectGroupUpdate = Partial<
  Pick<ProjectGroup, 'name' | 'isCollapsed' | 'tabOrder' | 'color' | 'hookSettings'>
> & { rootProjectOrder?: number | null }

export type ProjectGroupMutation = { groupId: string; updates: ProjectGroupUpdate }

export type ProjectGroupParentMove = { groupId: string; parentGroupId: string }

export type NestedRepoScanOptions = {
  maxDepth?: number
  maxRepos?: number
  timeoutMs?: number | null
  /** F8: keep scanning below a selected Git root instead of stopping at it (workspace setup, 3.3). */
  includeGitRoot?: boolean
  /** F8: list repos the root's `.gitignore` hides; build and dependency folders are still skipped. */
  includeIgnoredRepos?: boolean
}

export type NestedRepoCandidate = {
  path: string
  displayName: string
  depth: number
}

export type NestedRepoScanResult = {
  selectedPath: string
  selectedPathKind: 'git_repo' | 'non_git_folder'
  repos: NestedRepoCandidate[]
  truncated: boolean
  timedOut: boolean
  stopped: boolean
  durationMs: number
  maxDepth: number
  maxRepos: number
  timeoutMs: number | null
  /** Folders below the depth limit were not looked into (absent from older hosts). */
  depthCapped?: boolean
  /** Folders that could not be read; their repos, if any, are unknown. */
  unreadableFolders?: number
  /** The first unreadable folders with the host's own error (absent from older hosts). */
  unreadable?: NestedRepoUnreadableFolder[]
}

export type NestedRepoUnreadableFolder = { path: string; code?: string; message: string }

export type ProjectGroupImportMode = 'group' | 'separate'

export type ProjectGroupImportErrorCode = 'not_in_scan' | 'not_git_repository' | 'import_failed'

export type ProjectGroupImportProjectResult = {
  path: string
  projectId?: string
  status: 'imported' | 'already-known' | 'failed'
  error?: string
  errorCode?: ProjectGroupImportErrorCode
}

export type ProjectGroupImportResult = {
  group?: ProjectGroup
  projects: ProjectGroupImportProjectResult[]
  importedCount: number
  alreadyKnownCount: number
  failedCount: number
}
