// Transient setup chat view per workspace (Step 6C): the draft reads and the last refusal. Never persisted.
import type { UISlice, UISliceSet } from './ui-slice-contract'
import type { WorkspaceSetupChatLive } from './ui-slice-workspace-setup-contract'

export const EMPTY_CHAT_LIVE: WorkspaceSetupChatLive = { drafts: {}, refusal: null }

export function createWorkspaceSetupChatLiveActions(
  set: UISliceSet
): Pick<UISlice, 'workspaceSetupChatLiveByWorkspace' | 'setWorkspaceSetupChatLive'> {
  return {
    workspaceSetupChatLiveByWorkspace: {},
    setWorkspaceSetupChatLive: (workspaceKey, update) =>
      set((s) => {
        const current = s.workspaceSetupChatLiveByWorkspace[workspaceKey] ?? EMPTY_CHAT_LIVE
        const next = update(current)
        if (next === current) {
          return s
        }
        const workspaceSetupChatLiveByWorkspace = { ...s.workspaceSetupChatLiveByWorkspace }
        if (next) {
          workspaceSetupChatLiveByWorkspace[workspaceKey] = next
        } else {
          delete workspaceSetupChatLiveByWorkspace[workspaceKey]
        }
        return { workspaceSetupChatLiveByWorkspace }
      })
  }
}
