import { homedir } from 'node:os'
import { createInitialFolderWorkspaceState } from '../../../../shared/folder-workspaces/initial-folder-workspace-state'
import type { PersistedState } from '../../../../shared/orca-profiles/persisted-state-types'
import { createLocalProjectRecord } from '../../../workspaces/catalog/local-project-record'
import { FORK_PRODUCT_IDENTITY } from '../../../../shared/app-lifecycle/identity/fork-product-identity'

export function createInitialHomeWorkspaceState(state: PersistedState): PersistedState {
  if (!FORK_PRODUCT_IDENTITY.seedsHomeWorkspace) {
    return state
  }
  const home = createLocalProjectRecord({ path: homedir(), kind: 'folder', displayName: '~' })
  return createInitialFolderWorkspaceState(state, home)
}
