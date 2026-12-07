// 3.5 Rules reads team docs: a running Rules chat hears about team docs changed on Docs (typed messages go straight
// to the agent, so Aurox tells it in a context-only turn once it is idle). Chips fold the change in themselves.
import { useEffect } from 'react'
import { useAppStore } from '@/store'
import { ownedAgentSessionSurface } from '@/lib/agent-session/owned/owned-agent-session'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { useRulesTeamDocsSources } from './rules-team-docs-sources'
import {
  changedTeamDocs,
  contextFor,
  hasLiveSession,
  ownerOf
} from './workspace-setup-chat-context'
import { sendWorkspaceSetupChat } from './workspace-setup-chat'

const inFlight = new Set<string>()

function sendTeamDocsUpdate(workspaceKey: string): void {
  const context = contextFor(workspaceKey)
  if (inFlight.has(workspaceKey) || !context || !changedTeamDocs(context)) {
    return
  }
  // A terminal agent's message would only be shown for pasting: its next chip carries the change instead.
  const surface = ownedAgentSessionSurface(
    useAppStore.getState(),
    ownerOf(workspaceKey, context.root)
  )
  if (surface !== 'chat' || !hasLiveSession(workspaceKey, context.root)) {
    return
  }
  inFlight.add(workspaceKey)
  void sendWorkspaceSetupChat(workspaceKey, { kind: 'team-docs-update' }).finally(() =>
    inFlight.delete(workspaceKey)
  )
}

/** While the Rules chat is on screen: sends changed team docs when the chat is idle (never mid-turn). */
export function useTeamDocsChatUpdate(
  workspaceKey: string,
  session: WorkspaceSetupSession,
  phase: string
): void {
  const sourcesKey = useRulesTeamDocsSources(workspaceKey, session.draft)
    .map((source) => `${source.status}:${source.linkPath}`)
    .join('\n')
  const rulesStarted = session.chat?.rulesStarted === true
  const sent = session.chat?.teamDocsSent
  useEffect(() => {
    if (phase === 'idle' && rulesStarted) {
      sendTeamDocsUpdate(workspaceKey)
    }
  }, [workspaceKey, phase, rulesStarted, sent, sourcesKey])
}
