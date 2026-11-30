import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import {
  hasLiveHostCatalogApplied,
  subscribeLiveHostCatalogApplied
} from '@/store/host-catalog/live-host-catalog-signal'
import {
  getRepoExecutionHostId,
  LOCAL_EXECUTION_HOST_ID,
  parseExecutionHostId,
  type ExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import { normalizeRuntimePathForComparison } from '../../../../../shared/file-access/cross-platform-path'
import {
  resolveWorkspaceTabsMigration,
  type WorkspaceTabsMigrationTab
} from '../../../../../shared/workflow/workspace-tabs-migration'

type GroupRootTab = Extract<WorkspaceTabsMigrationTab, { kind: 'group-root' }>

const inFlight = new Set<ExecutionHostId>()
let queue: Promise<void> = Promise.resolve()

/** The catalog that answers for a host: a paired server's own, else this computer's (local and its SSH hosts). */
function catalogHostOf(hostId: ExecutionHostId): string {
  return parseExecutionHostId(hostId)?.kind === 'runtime' ? hostId : LOCAL_EXECUTION_HOST_ID
}

/** A host migrates only from live answers: its repo and its project-group catalogs both applied this session. */
function catalogReady(hostId: ExecutionHostId): boolean {
  const catalog = catalogHostOf(hostId)
  return (
    hasLiveHostCatalogApplied('repos', catalog) &&
    hasLiveHostCatalogApplied('project-groups', catalog)
  )
}

function knownHosts(state: Pick<AppState, 'repos' | 'projectGroups'>): Set<ExecutionHostId> {
  return new Set<ExecutionHostId>([
    LOCAL_EXECUTION_HOST_ID,
    ...state.repos.map((repo) => getRepoExecutionHostId(repo)),
    ...state.projectGroups.map((group) => getRepoExecutionHostId(group))
  ])
}

/**
 * The Repo standing for a ProjectGroup root, registering it as a `folder` repo (profile only, no files) when none
 * exists. Null when it cannot be had (an SSH host this desktop cannot register on, a hidden project at the root,
 * a failed registration); the shared resolver then keeps the group's member repos as tabs.
 */
async function groupRootRepoId(tab: GroupRootTab): Promise<string | null> {
  const host = parseExecutionHostId(tab.hostId)
  if (!host || host.kind === 'ssh') {
    return null
  }
  const key = normalizeRuntimePathForComparison(tab.path)
  const existing = useAppStore
    .getState()
    .repos.find(
      (repo) =>
        getRepoExecutionHostId(repo) === tab.hostId &&
        normalizeRuntimePathForComparison(repo.path) === key
    )
  if (existing) {
    return existing.hiddenAt ? null : existing.id
  }
  try {
    const repo = await useAppStore.getState().addRepoPath(tab.path, 'folder', {
      runtimeEnvironmentId: host.kind === 'runtime' ? host.environmentId : null,
      displayName: tab.name
    })
    return repo && !repo.hiddenAt ? repo.id : null
  } catch (error) {
    console.warn('[workspace-tabs] could not register a project group root', tab.path, error)
    return null
  }
}

async function migrateHosts(hosts: readonly ExecutionHostId[]): Promise<void> {
  const state = useAppStore.getState()
  const inHosts = (row: { connectionId?: string | null; executionHostId?: string | null }) =>
    hosts.includes(getRepoExecutionHostId(row))
  const repoIds = await resolveWorkspaceTabsMigration({
    repos: state.repos.filter(inHosts),
    projectGroups: state.projectGroups.filter((group) => group.parentPath && inHosts(group)),
    resolveGroupRoot: groupRootRepoId
  })
  // Marks the hosts done only now: a crash before this point migrates them again on the next start.
  useAppStore.getState().mergeMigratedWorkspaceTabs(hosts, repoIds)
}

function migrateReadyHosts(): void {
  const state = useAppStore.getState()
  const done = new Set(state.workflowWorkspaceMigratedHostIds ?? [])
  const hosts = [...knownHosts(state)].filter(
    (host) => !done.has(host) && !inFlight.has(host) && catalogReady(host)
  )
  if (hosts.length === 0) {
    return
  }
  for (const host of hosts) {
    inFlight.add(host)
  }
  queue = queue
    .then(() => migrateHosts(hosts))
    .catch((error: unknown) => console.warn('[workspace-tabs] migration failed', error))
    .finally(() => {
      for (const host of hosts) {
        inFlight.delete(host)
      }
      // Hosts that became ready while this batch ran.
      migrateReadyHosts()
    })
}

let installed = false

/**
 * D16, once per host: when a host's repo and project-group catalogs have both answered live, its existing
 * projects become tabs (merged, never overwriting the user's tabs). Runs now for hosts already loaded, then on
 * each live catalog answer, so a paired server that connects later migrates when its catalog first arrives.
 * Call after the persisted UI is hydrated.
 */
export function installWorkspaceTabsMigration(): void {
  if (installed) {
    return
  }
  installed = true
  subscribeLiveHostCatalogApplied(migrateReadyHosts)
  migrateReadyHosts()
}
