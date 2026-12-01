// Continue on Start and Rules takes the agent's latest valid plan (3.2, 3.5): the member who chatted has confirmed it.
// A plan Continue cannot take (problems, or the agent still writing on Rules) is never dropped silently: D19 alert.
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import { ruleTableOutputs } from '../../../../../../shared/workflow/workspace-setup-rule-outputs'
import type { SetupChatDraftKind } from '../../../../../../shared/workspace-kit/setup-chat-prompts'
import { sendWorkspaceSetupChat } from '../setup-session/workspace-setup-chat'
import type { WizardAlert } from './wizard-step-gate'
import {
  reviewWorkspaceRulePlan,
  reviewWorkspaceSetupPlan
} from '../setup-session/workspace-setup-chat-review'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { setupChatTurnOver } from '../setup-chat/use-setup-chat-lifecycle'

/** `mid-turn`: Rules while the agent still writes; `invalid`: the latest plan has problems; `superseded`: it changed. */
export type PlanContinueRefusal = 'mid-turn' | 'invalid' | 'superseded'

export type PlanContinue = { ok: true } | { ok: false; reason: PlanContinueRefusal }

/** The latest read of this launch's plan has problems Orca reported (never one already taken). */
function invalidPlan(view: WorkspaceSetupChatView, kind: SetupChatDraftKind): boolean {
  const read = view.drafts[kind]
  const chat = view.chat
  if (!read || !chat || read.pin.launchId !== chat.launchId) {
    return false
  }
  const taken = kind === 'rule-plan' ? chat.reviewed.rulePlan : chat.reviewed.setupPlan
  return (
    (read.status === 'invalid' || read.status === 'too-large' || read.status === 'unreadable') &&
    read.signature !== taken
  )
}

/**
 * What Continue does with the step's plan: Rules waits for the agent's turn to end (unless the member continues
 * with the table as it is), then takes the shown revision; Start takes the shown one. Never an unseen revision: a
 * file rewritten since Orca's read is `superseded`.
 */
export async function takeStepPlanOnContinue(
  workspaceKey: string,
  stepId: 'start' | 'rules',
  view: WorkspaceSetupChatView,
  options: { currentTable?: boolean } = {}
): Promise<PlanContinue> {
  if (!view.chat) {
    return { ok: true }
  }
  const kind: SetupChatDraftKind = stepId === 'start' ? 'setup-plan' : 'rule-plan'
  if (options.currentTable) {
    return { ok: true }
  }
  if (stepId === 'rules' && !setupChatTurnOver(view)) {
    return { ok: false, reason: 'mid-turn' }
  }
  if (invalidPlan(view, kind)) {
    return { ok: false, reason: 'invalid' }
  }
  const ready = stepId === 'start' ? view.setupPlanReady : view.rulePlanReady
  const read = view.drafts[kind]
  if (!ready || !read?.signature) {
    return { ok: true }
  }
  const expected = { launchId: read.pin.launchId, signature: read.signature }
  const result =
    stepId === 'start'
      ? await reviewWorkspaceSetupPlan(workspaceKey, expected)
      : await reviewWorkspaceRulePlan(workspaceKey, expected)
  if (result.ok || result.reason === 'no-plan' || result.reason === 'no-session') {
    return { ok: true }
  }
  return { ok: false, reason: result.reason === 'invalid' ? 'invalid' : 'superseded' }
}

/** D19 for a plan Continue could not take: the ways forward are buttons in the alert. */
export function planContinueAlert(
  workspaceKey: string,
  stepId: 'start' | 'rules',
  reason: PlanContinueRefusal,
  args: { agentId: string | null; onContinueCurrent: () => void; onSkip: () => void }
): WizardAlert {
  const agent =
    args.agentId && isTuiAgent(args.agentId)
      ? getAgentLabel(args.agentId)
      : translate('workflow.setup.start.theAi', 'the setup AI')
  const fix = {
    label: translate('workflow.setup.chat.askToFix', 'Ask {{agent}} to fix', { agent }),
    run: () =>
      void sendWorkspaceSetupChat(workspaceKey, {
        kind: 'fix',
        draft: stepId === 'start' ? 'setup-plan' : 'rule-plan'
      })
  }
  const withCurrent = {
    label:
      stepId === 'rules'
        ? translate('workflow.setup.rules.continueCurrent', 'Continue with current table')
        : translate('workflow.setup.start.continueWithout', 'Continue without it'),
    run: args.onContinueCurrent
  }
  const skip = { label: translate('workflow.setup.skipStep', 'Skip step'), run: args.onSkip }
  if (reason === 'mid-turn') {
    return {
      text: translate('workflow.setup.rules.stillUpdating', '{{agent}} is still updating rules…', {
        agent
      }),
      details: [],
      actions: [withCurrent]
    }
  }
  if (reason === 'superseded') {
    return {
      text: translate(
        'workflow.setup.chat.planChangedContinue',
        'The plan changed while Orca read it. Check it, then Continue again.'
      ),
      details: []
    }
  }
  if (stepId === 'start') {
    return {
      text: translate(
        'workflow.setup.start.planInvalid',
        '{{agent}}’s setup plan has problems, so it isn’t used. Ask {{agent}} to fix it, or continue without it.',
        { agent }
      ),
      details: [],
      actions: [fix, withCurrent]
    }
  }
  const draft = useAppStore.getState().workspaceSetupByWorkspace[workspaceKey]?.draft
  const written = draft ? ruleTableOutputs(draft) : null
  const hasTable =
    written !== null &&
    written.files.length + written.alwaysLines.length + written.docLinks.length > 0
  return {
    text: translate(
      'workflow.setup.rules.planInvalid',
      '{{agent}}’s rule plan has problems, so it isn’t in the table. Ask {{agent}} to fix it, or Skip step to set up without rules.',
      { agent }
    ),
    details: [],
    actions: hasTable ? [fix, withCurrent, skip] : [fix, skip]
  }
}
