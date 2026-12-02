import { useCallback } from 'react'
import { useAppStore } from '@/store'
import { usePreSessionNativeChatOptions } from '@/components/native-chat/session/options/structured/use-pre-session-native-chat-options'
import type { PendingWorktreeCreation } from '@/lib/workspace/creation/pending-worktree-creation'

export function usePendingNativeChatOptions(
  entry: PendingWorktreeCreation | undefined,
  executionHostId: string | undefined,
  worktreeId: string | undefined
) {
  const creationId = entry?.creationId
  const onPick = useCallback(
    (id: string, encoded: string) => {
      const store = useAppStore.getState()
      const current = creationId ? store.pendingWorktreeCreations[creationId] : undefined
      if (current && !current.chatInputHandedOff) {
        store.updatePendingWorktreeCreation(current.creationId, {
          chatSessionOptions: { [id]: encoded }
        })
      }
    },
    [creationId]
  )
  return usePreSessionNativeChatOptions({
    agent: entry?.request.agent,
    executionHostId,
    worktreeId,
    scopeKey: creationId,
    picks:
      entry?.request.launchInputs?.chatSessionOptions ??
      entry?.request.launchInputs?.sessionOptions,
    settable: entry?.chatInputHandedOff !== true,
    onPick
  })
}
