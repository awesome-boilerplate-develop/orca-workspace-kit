import type { RpcContext } from '../../core'
import { ownedTerminalHiddenFrom } from '../../../session-tabs/owned/owned-session-tab-registry'

/** An owned terminal (Project Setup's agent) is closed by its owner, never by a paired device. */
export async function refuseOwnedTerminalForPairedDevice(
  context: RpcContext,
  handle: string
): Promise<void> {
  if (context.pairedDeviceId === undefined) {
    return
  }
  const { terminals } = await context.runtime.listTerminals(undefined, undefined, {
    handles: [handle]
  })
  if (terminals.some((terminal) => ownedTerminalHiddenFrom(context, terminal))) {
    throw new Error('terminal_not_found')
  }
}
