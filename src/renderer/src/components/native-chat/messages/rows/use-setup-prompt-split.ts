// A Project Setup launch prompt in the transcript (3.2): folded only when its marker nonce is one a setup recorded.
import { useMemo } from 'react'
import { useAppStore } from '@/store'
import {
  setupChatPromptNonces,
  splitSetupChatPrompt
} from '../../../../../../shared/workspace-kit/setup-chat-prompt-fold'

export function useSetupPromptSplit(
  markdown: string,
  fromAgent: boolean
): { instructions: string; memberMessage: string } | null {
  const nonces = useMemo(
    () => (fromAgent ? [] : setupChatPromptNonces(markdown)),
    [fromAgent, markdown]
  )
  const known = useAppStore((state) => {
    if (nonces.length === 0) {
      return ''
    }
    const recorded = new Set(
      Object.values(state.workspaceSetupByWorkspace).flatMap((session) =>
        session?.chat?.promptNonce ? [session.chat.promptNonce] : []
      )
    )
    return nonces.find((nonce) => recorded.has(nonce)) ?? ''
  })
  return useMemo(
    () => (known ? splitSetupChatPrompt(markdown, (nonce) => nonce === known) : null),
    [known, markdown]
  )
}
