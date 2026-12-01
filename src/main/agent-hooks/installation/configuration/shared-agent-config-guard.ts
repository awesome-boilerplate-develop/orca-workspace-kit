import { AsyncLocalStorage } from 'node:async_hooks'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { FORK_PRODUCT_IDENTITY } from '../../../../shared/app-lifecycle/identity/fork-product-identity'

type SharedAgentConfigPolicy = { homeDir: string; ownedRoots: readonly string[] }

// Process-wide; installed by app and CLI startup only, so unit tests keep writing their temp homes.
let policy: SharedAgentConfigPolicy | null = null
const forkOwnedEntryRemoval = new AsyncLocalStorage<true>()

export class SharedAgentConfigWriteRefusedError extends Error {
  constructor(readonly path: string) {
    super(
      `${FORK_PRODUCT_IDENTITY.productName} does not change agent config or skills shared with Orca: ${path}`
    )
    this.name = 'SharedAgentConfigWriteRefusedError'
  }
}

/** From now on, agent-config writers refuse user-global locations outside this product's own folders. */
export function enforceSharedAgentConfigPolicy(next: SharedAgentConfigPolicy): void {
  policy = FORK_PRODUCT_IDENTITY.writesSharedAgentConfig ? null : next
}

function fold(path: string): string {
  const resolved = resolve(path)
  return process.platform === 'linux' ? resolved : resolved.toLowerCase()
}

function isWithin(root: string, path: string): boolean {
  const rel = relative(fold(root), fold(path))
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

/** Hidden folders and Library under the user's home hold agent configs every Orca app shares. */
export function isSharedAgentConfigPath(path: string): boolean {
  if (!policy || !isWithin(policy.homeDir, path)) {
    return false
  }
  if (policy.ownedRoots.some((root) => isWithin(root, path))) {
    return false
  }
  const first = relative(fold(policy.homeDir), fold(path)).split(sep)[0] ?? ''
  return first.startsWith('.') || first.toLowerCase() === 'library'
}

export function assertMayWriteAgentConfig(path: string): void {
  if (isSharedAgentConfigPath(path) && !forkOwnedEntryRemoval.getStore()) {
    throw new SharedAgentConfigWriteRefusedError(path)
  }
}

/** Removers match only this product's own entries, so cleanup of an older build may edit shared files. */
export function removeForkOwnedAgentConfigEntries<T>(run: () => T): T {
  return forkOwnedEntryRemoval.run(true, run)
}
