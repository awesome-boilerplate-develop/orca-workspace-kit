import { useEffect } from 'react'
import { useAppStore } from '@/store'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkspaceSetupAgents } from '../sections/use-workspace-setup-agents'

/** P13: an untouched guided draft (no AI yet) takes Aurox's default agent when it is detected and usable here. */
export function useDefaultAgentSeed(
  workspaceKey: string,
  session: Pick<WorkspaceSetupSession, 'mode' | 'draft'>,
  {
    agents,
    orcaDefault,
    signInSettled
  }: Pick<WorkspaceSetupAgents, 'agents' | 'orcaDefault' | 'signInSettled'>
): void {
  // Waits for the host's sign-in answer, so a default that turns out signed out is never picked.
  const seedAgent =
    session.mode === 'guided' && session.draft.agent.agentId === null && signInSettled
      ? (agents?.find((agent) => agent.id === orcaDefault && agent.usable)?.id ?? null)
      : null
  useEffect(() => {
    if (seedAgent) {
      useAppStore
        .getState()
        .updateWorkspaceSetupDraft(workspaceKey, (current) =>
          current.agent.agentId === null
            ? { ...current, agent: { ...current.agent, agentId: seedAgent } }
            : current
        )
    }
  }, [seedAgent, workspaceKey])
}
