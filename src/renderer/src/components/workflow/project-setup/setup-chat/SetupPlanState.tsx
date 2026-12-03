import type React from 'react'
import { useId, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { SetupChatDraftKind } from '../../../../../../shared/workspace-kit/setup-chat-prompts'
import type {
  WorkspaceSetupSession,
  WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import { sendWorkspaceSetupChat } from '../setup-session/workspace-setup-chat'
import {
  reviewWorkspaceRulePlan,
  reviewWorkspaceSetupPlan
} from '../setup-session/workspace-setup-chat-review'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { readWorkspaceSetupDrafts } from '../setup-session/workspace-setup-draft-reader'
import { SetupChatDraftState } from './SetupChatDraftState'
import { SetupPlanQuestions, setupAnswersKey, useOpenSetupQuestions } from './SetupPlanQuestions'
import { usePlanAnnouncement } from './use-plan-announcement'
import { planChangedText } from './SendAnswersRow'

/**
 * The step's plan as the chat last wrote it for this launch (3.2, 3.5): its bar with Review or Ask … to fix, and on
 * Start the plan's open questions with their answers. Start shows it in the step, under the scan, so the chat pane
 * keeps its room for the transcript; Rules shows it in the chat panel.
 */
export function SetupPlanState({
  workspaceKey,
  stepId,
  session,
  view,
  agentLabel,
  onGoTo
}: {
  workspaceKey: string
  stepId: 'start' | 'rules'
  session: WorkspaceSetupSession
  view: WorkspaceSetupChatView
  agentLabel: string
  onGoTo: (stepId: WorkspaceSetupStepId) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [busy, setBusy] = useState<'review' | 'fix' | 'retry' | null>(null)
  const [reviewError, setReviewError] = useState<string | null>(null)
  const reviewErrorId = useId()
  // Outlives the questions it was about: they are replaced by the new revision's as soon as Orca reads it.
  const [planChanged, setPlanChanged] = useState(false)
  const draftKind: SetupChatDraftKind = stepId === 'start' ? 'setup-plan' : 'rule-plan'
  const read = view.drafts[draftKind]
  const currentRead = read && view.chat && read.pin.launchId === view.chat.launchId ? read : null
  const planReady = stepId === 'start' ? view.setupPlanReady : view.rulePlanReady
  const setupPlan = currentRead?.plan?.kind === 'setup-plan' ? currentRead.plan : null
  const questions = setupPlan?.openQuestions ?? []
  const answersKey =
    stepId === 'start' && currentRead?.signature && questions.length > 0
      ? setupAnswersKey(session.setupId, currentRead.pin.launchId, currentRead.signature)
      : null
  const openQuestions = useOpenSetupQuestions(workspaceKey, answersKey, questions)
  const announcement = usePlanAnnouncement(
    planReady && currentRead
      ? `${stepId}:${currentRead.pin.launchId}:${currentRead.signature}`
      : null,
    stepId === 'start'
      ? t('workflow.setup.chat.planReadyAnnounce', 'Setup plan ready. Review plan.')
      : t('workflow.setup.chat.rulePlanReadyAnnounce', 'Rule plan ready. Review rule plan.')
  )

  const run = (kind: 'review' | 'fix' | 'retry', action: () => Promise<unknown>): void => {
    setBusy(kind)
    setReviewError(null)
    setPlanChanged(false)
    void action().finally(() => setBusy(null))
  }
  // Review takes exactly the revision on screen: another launch or a rewritten file is `superseded` (6C).
  const review = (): void =>
    run('review', async () => {
      if (!currentRead?.signature) {
        return
      }
      const expected = { launchId: currentRead.pin.launchId, signature: currentRead.signature }
      const result =
        stepId === 'start'
          ? await reviewWorkspaceSetupPlan(workspaceKey, expected)
          : await reviewWorkspaceRulePlan(workspaceKey, { expected })
      if (result.ok) {
        if (stepId === 'start') {
          onGoTo('repositories')
        }
        return
      }
      setReviewError(
        result.reason === 'superseded'
          ? t(
              'workflow.setup.chat.reviewSuperseded',
              'The plan changed while Aurox read it. Review it again.'
            )
          : result.reason === 'invalid'
            ? t(
                'workflow.setup.chat.reviewInvalid',
                'The plan has problems now. Ask {{agent}} to fix them.',
                {
                  agent: agentLabel
                }
              )
            : t('workflow.setup.chat.reviewMissing', 'There is no plan to review yet.')
      )
    })
  const retry = (): void => run('retry', () => readWorkspaceSetupDrafts(workspaceKey))
  const fix = (): void =>
    run('fix', () => sendWorkspaceSetupChat(workspaceKey, { kind: 'fix', draft: draftKind }))

  return (
    <div className="flex flex-col gap-2" data-setup-plan-state={stepId}>
      <SetupChatDraftState
        stepId={stepId}
        read={currentRead}
        ready={planReady}
        reviewed={
          stepId === 'start'
            ? view.chat?.reviewed.setupPlan === currentRead?.signature
            : view.chat?.reviewed.rulePlan === currentRead?.signature
        }
        agentLabel={agentLabel}
        busy={busy}
        openQuestions={openQuestions}
        reviewErrorId={reviewError ? reviewErrorId : undefined}
        onReview={review}
        onFix={fix}
        onRetry={retry}
      />
      {reviewError ? (
        <p id={reviewErrorId} role="alert" className="text-xs text-destructive">
          {reviewError}
        </p>
      ) : null}
      {planChanged ? (
        <p role="status" className="text-xs text-status-warning-text" data-setup-plan-changed>
          {planChangedText(t)}
        </p>
      ) : null}
      {answersKey && currentRead?.signature ? (
        <SetupPlanQuestions
          key={answersKey}
          workspaceKey={workspaceKey}
          draftKey={answersKey}
          expected={{ launchId: currentRead.pin.launchId, signature: currentRead.signature }}
          questions={questions}
          agentLabel={agentLabel}
          onPlanChanged={setPlanChanged}
        />
      ) : null}
      {/* Stable region: each new plan revision is announced once (3.10). */}
      <div className="sr-only" aria-live="polite" data-setup-chat-announce>
        {announcement}
      </div>
    </div>
  )
}
