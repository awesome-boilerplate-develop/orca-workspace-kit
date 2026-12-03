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
  requestRuleSuggestions,
  reviewWorkspaceRulePlan,
  reviewWorkspaceSetupPlan,
  ruleSuggestionsRequested
} from '../setup-session/workspace-setup-chat-review'
import { readWorkspaceSetupDrafts } from '../setup-session/workspace-setup-draft-reader'
import { selectWorkspaceSetupSession } from '../engine/workspace-setup-root'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { setupChatTurnOver } from '../setup-chat/use-setup-chat-lifecycle'
import { capitalizeSentenceStarts } from '../setup-copy-sentences'

/**
 * `mid-turn`: Rules while the agent still writes; `invalid`, `too-large`, `unreadable`: the latest plan on disk
 * cannot be used as it is; `superseded`: it kept changing while Orca read it.
 */
export type PlanContinueRefusal = 'mid-turn' | 'invalid' | 'too-large' | 'unreadable' | 'superseded'

export type PlanContinue =
  | { ok: true }
  | { ok: false; reason: PlanContinueRefusal; message?: string }

const READ_ATTEMPTS = 3

/**
 * What Continue does with the step's plan (3.2, 3.5): Rules waits for the agent's turn to end (unless the member
 * continues with the table as it is). Then the plan is read from disk now, never only the cached read (a write may
 * sit in the watcher's debounce), and a version not merged yet is merged as read; a read or merge that another write
 * superseded is retried on the latest. A plan that cannot be used is a refusal, never skipped silently.
 */
export async function takeStepPlanOnContinue(
  workspaceKey: string,
  stepId: 'start' | 'rules',
  view: WorkspaceSetupChatView,
  options: { currentTable?: boolean } = {}
): Promise<PlanContinue> {
  if (!view.chat || options.currentTable) {
    return { ok: true }
  }
  if (stepId === 'rules' && !setupChatTurnOver(view)) {
    return { ok: false, reason: 'mid-turn' }
  }
  const kind: SetupChatDraftKind = stepId === 'start' ? 'setup-plan' : 'rule-plan'
  for (let attempt = 0; attempt < READ_ATTEMPTS; attempt += 1) {
    const result = await readWorkspaceSetupDrafts(workspaceKey)
    if (!result) {
      return { ok: true }
    }
    if (!result.current) {
      continue
    }
    const read = result.drafts[kind]
    const reviewed = selectWorkspaceSetupSession(workspaceKey)?.chat?.reviewed
    const taken = kind === 'rule-plan' ? reviewed?.rulePlan : reviewed?.setupPlan
    if (!read || read.status === 'missing' || read.status === 'stale' || read.signature === taken) {
      return { ok: true }
    }
    if (read.status === 'too-large' || read.status === 'unreadable') {
      return { ok: false, reason: read.status, ...(read.message ? { message: read.message } : {}) }
    }
    if (read.status !== 'valid' || !read.signature) {
      return { ok: false, reason: 'invalid' }
    }
    const expected = { launchId: result.pin.launchId, signature: read.signature }
    const answersSuggest = ruleSuggestionsRequested(
      workspaceKey,
      expected.launchId,
      view.turnEndedAt
    )
    const merged =
      stepId === 'start'
        ? await reviewWorkspaceSetupPlan(workspaceKey, expected)
        : await reviewWorkspaceRulePlan(workspaceKey, {
            expected,
            acceptSuggestions: answersSuggest
          })
    if (merged.ok) {
      if (answersSuggest) {
        requestRuleSuggestions(workspaceKey, null)
      }
      return { ok: true }
    }
    if (merged.reason === 'invalid') {
      return { ok: false, reason: 'invalid' }
    }
    if (merged.reason !== 'superseded') {
      return { ok: true }
    }
  }
  return { ok: false, reason: 'superseded' }
}

/** D19 for a plan Continue could not take: the ways forward are buttons in the alert. */
export function planContinueAlert(
  workspaceKey: string,
  stepId: 'start' | 'rules',
  reason: PlanContinueRefusal,
  args: {
    agentId: string | null
    onContinueCurrent: () => void
    onSkip: () => void
    onRetry: () => void
    message?: string
  }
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
      text: capitalizeSentenceStarts(
        translate('workflow.setup.rules.stillUpdating', '{{agent}} is still updating rules…', {
          agent
        })
      ),
      details: [],
      actions: [withCurrent]
    }
  }
  const retry = { label: translate('workflow.workspace.retry', 'Retry'), run: args.onRetry }
  const way = stepId === 'rules' ? skip : withCurrent
  if (reason === 'superseded') {
    return {
      text: capitalizeSentenceStarts(
        translate(
          'workflow.setup.chat.planKeptChanging',
          '{{agent}} kept changing the plan while Aurox read it. Wait a moment, then Retry.',
          { agent }
        )
      ),
      details: [],
      actions: [retry]
    }
  }
  if (reason === 'too-large') {
    return {
      text: capitalizeSentenceStarts(
        translate(
          'workflow.setup.chat.planTooLargeContinue',
          '{{agent}}’s plan file is too large for Aurox to read, so it isn’t used. Ask {{agent}} to fix it, or go on without it.',
          { agent }
        )
      ),
      details: [],
      actions: [fix, way]
    }
  }
  if (reason === 'unreadable') {
    return {
      text: translate(
        'workflow.setup.chat.planUnreadableContinue',
        'Aurox could not read {{agent}}’s plan file, so it isn’t used yet. Retry, or go on without it.',
        { agent }
      ),
      details: args.message ? [args.message] : [],
      actions: [retry, way]
    }
  }
  if (stepId === 'start') {
    return {
      text: capitalizeSentenceStarts(
        translate(
          'workflow.setup.start.planInvalid',
          '{{agent}}’s setup plan has problems, so it isn’t used. Ask {{agent}} to fix it, or continue without it.',
          { agent }
        )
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
    text: capitalizeSentenceStarts(
      translate(
        'workflow.setup.rules.planInvalid',
        '{{agent}}’s rule plan has problems, so it isn’t in the table. Ask {{agent}} to fix it, or Skip step to set up without rules.',
        { agent }
      )
    ),
    details: [],
    actions: hasTable ? [fix, withCurrent, skip] : [fix, skip]
  }
}
