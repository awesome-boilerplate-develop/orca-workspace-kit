import { createNonSecureContextUuid } from '../../../../../../shared/identifiers/non-secure-context-uuid'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import type { WorkspaceSetupChat } from '../../../../../../shared/workflow/workspace-setup-session'
import type { OwnedAgentSessionLaunch } from '@/lib/agent-session/owned/owned-agent-session'
import {
  teamDocsSignature,
  type RulesPromptTeamDocs
} from '../../../../../../shared/workspace-kit/setup-chat-team-docs-lines'

type LaunchedChatInput = {
  previous: WorkspaceSetupChat | null | undefined
  pendingDescription: string | null | undefined
  agent: TuiAgent
  launch: Extract<OwnedAgentSessionLaunch, { ok: true }>
  rulesStarted: boolean
  skillsStarted: boolean
  baseline: WorkspaceSetupChat['baseline']
  promptNonce: string
  ownTurn: boolean
  rulesTeamDocs: RulesPromptTeamDocs | null
}

/** The recorded chat after a launch: earlier progress (rules, skills, drafts reviewed) carries over. */
export function buildLaunchedChat(input: LaunchedChatInput): WorkspaceSetupChat {
  const { previous, launch } = input
  const description = input.pendingDescription ?? previous?.description
  return {
    agent: input.agent,
    surface: launch.surface,
    tabId: launch.tabId,
    launchId: createNonSecureContextUuid(),
    launchedAt: Date.now(),
    rulesStarted: input.rulesStarted || (previous?.rulesStarted ?? false),
    skillsStarted: input.skillsStarted || (previous?.skillsStarted ?? false),
    baseline: previous?.baseline ?? input.baseline,
    setupPlanNotes: previous?.setupPlanNotes ?? [],
    reviewed: previous?.reviewed ?? { setupPlan: null, rulePlan: null, skillPlan: null },
    promptNonce: input.promptNonce,
    ownTurn: input.ownTurn ? { after: null } : null,
    ...(input.rulesTeamDocs
      ? { teamDocsSent: teamDocsSignature(input.rulesTeamDocs) }
      : previous?.teamDocsSent
        ? { teamDocsSent: previous.teamDocsSent }
        : {}),
    ...(description ? { description } : {})
  }
}
