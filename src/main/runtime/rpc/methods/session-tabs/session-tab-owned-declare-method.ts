import { defineMethod } from '../../core'
import { DeclareOwnedSessionTabs } from '../../../../../shared/rpc-contract/session-tabs/owned-session-tabs-params'
import { declareOwnedSessionTabs } from '../../../session-tabs/owned/owned-session-tab-registry'

/** This machine's window hides its own tabs; a paired device cannot hide tabs from the others. */
export const SESSION_TAB_DECLARE_OWNED_METHOD = defineMethod({
  name: 'session.tabs.declareOwned',
  permission: 'workspace',
  params: DeclareOwnedSessionTabs,
  handler: async (params, { pairedDeviceId }) => {
    if (pairedDeviceId !== undefined) {
      throw new Error('forbidden')
    }
    declareOwnedSessionTabs(params)
    return { declared: true }
  }
})
