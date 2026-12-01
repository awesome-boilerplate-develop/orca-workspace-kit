import { callRuntimeRpc } from '../../runtime/rpc/calls/runtime-rpc-call'
import type { RuntimeClientTarget } from '../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import type { ExecutionHostId } from '../../../../shared/execution-host/execution-host'

/** Removes a project on the host that owns it, always host-scoped (#13071). */
export async function removeRepoOnOwner(
  target: RuntimeClientTarget,
  projectId: string,
  ownerHostId: ExecutionHostId,
  options: { deregisterOnly?: boolean; expectedPath?: string } = {}
): Promise<void> {
  const { deregisterOnly, expectedPath } = options
  if (target.kind === 'local') {
    await window.api.repos.removeForHost({
      repoId: projectId,
      hostId: ownerHostId,
      ...(deregisterOnly ? { deregisterOnly, ...(expectedPath ? { expectedPath } : {}) } : {})
    })
    return
  }
  // A peer's repo.rm cannot promise to delete nothing; refuse rather than send it.
  if (deregisterOnly) {
    throw new Error('deregister_only_unsupported')
  }
  // The user's removal may wake an idle-stopped WSL host (#46567).
  await callRuntimeRpc(target, 'repo.rm', { repo: projectId }, { timeoutMs: 15_000, wake: true })
}

/** Explicit removal sweeps this desktop’s persisted host rows; startup never does (#17776). */
export async function dropPairedHostResidue(
  target: RuntimeClientTarget,
  projectId: string,
  ownerHostId: ExecutionHostId
): Promise<void> {
  if (target.kind !== 'environment') {
    return
  }
  // Paired web stores none and its bridge throws synchronously.
  try {
    await window.api.repos.removeForHost({ repoId: projectId, hostId: ownerHostId })
  } catch (error) {
    console.warn('[repos] failed to drop paired-host project residue', error)
  }
}
