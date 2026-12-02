import { useMemo } from 'react'
import { useAppViewExternalStore } from '@/store/retained-views/app-state-view'
import {
  ownedAgentSessionChatSupport,
  type OwnedAgentSessionChatSupport
} from '@/lib/agent-session/owned/owned-agent-session-chat-support'
import {
  readLocalRuntimeCapabilityObservation,
  subscribeLocalRuntimeCapabilityObservation
} from '@/runtime/hosts/capabilities/local-runtime-capabilities'
import { useHostStructuredAgentsVersion } from '@/runtime/native-chat/agent-catalogs/chat-provider-agents'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'

/** Changes when the host's registered agents or capabilities do, the facts a chat's support is read from. */
function useChatSupportFacts(): [number, ReturnType<typeof readLocalRuntimeCapabilityObservation>] {
  const agentsVersion = useHostStructuredAgentsVersion()
  const capabilities = useAppViewExternalStore(
    subscribeLocalRuntimeCapabilityObservation,
    readLocalRuntimeCapabilityObservation,
    readLocalRuntimeCapabilityObservation
  )
  return [agentsVersion, capabilities]
}

/** Which setup agents get a native chat at this checkout; the rest run their terminal with messages pasted by hand. */
export function useSetupChatSupportOf(
  worktreeId: string,
  agents: readonly TuiAgent[] | null
): ReadonlyMap<TuiAgent, OwnedAgentSessionChatSupport> {
  const [agentsVersion, capabilities] = useChatSupportFacts()
  return useMemo(
    () =>
      new Map(
        (agents ?? []).map((agent) => [agent, ownedAgentSessionChatSupport(agent, worktreeId)])
      ),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the versions stand for host facts read outside React state.
    [agents, worktreeId, agentsVersion, capabilities]
  )
}
