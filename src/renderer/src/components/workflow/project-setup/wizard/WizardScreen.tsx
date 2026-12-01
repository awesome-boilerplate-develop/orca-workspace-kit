import type React from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStateViewActive } from '@/store/retained-views/app-state-view'
import { pastedCloneEdits } from '../../../../../../shared/workflow/workspace-setup-clone-paste'
import {
  applyMemberDraftEdit,
  type WorkspaceSetupMemberEdit
} from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { workspaceSetupPlanSignature } from '../../../../../../shared/workflow/workspace-setup-plan'
import {
  OPTIONAL_WORKSPACE_SETUP_STEPS,
  WORKSPACE_SETUP_STEPS,
  type WorkspaceSetupSession,
  type WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkflowWorkspaceView } from '../../tab/workflow-workspace-view'
import {
  retryWorkspaceSetupApply,
  skipWorkspaceSetupTask
} from '../engine/workspace-setup-apply-runner'
import { startReviewedApply } from './wizard-apply-start'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'
import { chooseWorkspaceSetupKind, rescanWorkspaceSetup } from '../engine/workspace-setup-start'
import { useWorkspaceSetupPlan } from '../engine/use-workspace-setup-plan'
import { useWorkspaceSetupWizardPresence } from '../engine/use-workspace-setup-wizard-presence'
import { openTerminalAtWorkspaceRoot } from '../workspace-root-terminal'
import { useWorkspaceSetupAgents } from '../sections/use-workspace-setup-agents'
import type { WorkspaceSetupSectionContext } from '../sections/setup-section-props'
import { ApplyRunView } from './ApplyRunView'
import { CancelSetupDialog } from './CancelSetupDialog'
import { WizardFooter } from './WizardFooter'
import { wizardPrimaryAction } from './wizard-primary-action'
import { wizardExits } from './wizard-exits'
import { useRunViewOwnership } from './use-run-view-ownership'
import { WizardHeader } from './WizardHeader'
import { WizardNotices } from './WizardNotices'
import { WizardStepBody } from './WizardStepBody'
import { WizardStepRail } from './WizardStepRail'
import { useShownOnScreen } from './use-shown-on-screen'
import { wizardKeyDownHandler } from './wizard-key-handler'
import { useDefaultAgentSeed } from './use-default-agent-seed'
import { useQueuedStepAction } from './use-queued-step-action'
import { useWizardStepFocus } from './use-wizard-step-focus'
import { SetupChatPanel } from '../setup-chat/SetupChatPanel'
import { useWizardSetupChat } from '../setup-chat/use-setup-chat-lifecycle'
import {
  stepWaitsForHostFacts,
  wizardStepAlert,
  workspaceSetupProblems,
  workspaceSetupStepBlocker,
  type WizardAlert
} from './wizard-step-gate'
import {
  planContinueAlert,
  takeStepPlanOnContinue,
  type PlanContinueRefusal
} from './wizard-plan-continue'

type ApplyRefusal = WizardAlert

/** One open session: rail, step, alerts, footer and keyboard (3.10). */
export function WizardScreen({
  view,
  root,
  session,
  rerun,
  onFinished
}: {
  view: WorkflowWorkspaceView
  root: WorkspaceSetupRoot
  session: WorkspaceSetupSession
  /** Run guided setup again: Close replaces Finish later and asks before discarding changed answers. */
  rerun: boolean
  onFinished: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const key = view.root.key
  const store = useAppStore.getState
  const run = session.apply
  const { draft } = session
  const steps = WORKSPACE_SETUP_STEPS[draft.kind]
  const stepId: WorkspaceSetupStepId = run
    ? 'review-apply'
    : steps.includes(session.wizard.stepId)
      ? session.wizard.stepId
      : steps[0]
  const index = steps.indexOf(stepId)
  const plan = useWorkspaceSetupPlan(key, root, session, {
    enabled: run === null,
    recordClaudeFacts: true
  })
  const agentsModel = useWorkspaceSetupAgents(
    root,
    run === null && (stepId === 'choose-ai' || stepId === 'review-apply')
  )
  const { agents } = agentsModel
  const [attempt, setAttempt] = useState<{ stepId: WorkspaceSetupStepId; count: number } | null>(
    null
  )
  const [refusal, setRefusal] = useState<ApplyRefusal | null>(null)
  const [applyStarting, setApplyStarting] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const primaryRef = useRef<HTMLButtonElement>(null)
  const laidOut = useShownOnScreen(containerRef)
  const viewActive = useAppStateViewActive()
  const shown = laidOut && viewActive
  useWorkspaceSetupWizardPresence(key, shown)
  const owner = useRunViewOwnership(key, shown)

  const onEdit = (edit: WorkspaceSetupMemberEdit): void =>
    store().editWorkspaceSetupDraft(key, edit)
  useDefaultAgentSeed(key, session, agentsModel)
  const chat = useWizardSetupChat(key, root, session, stepId, shown)

  const lastPlan = plan.plan
  const problems = useMemo(
    () => workspaceSetupProblems(session, { plan: lastPlan, status: plan.status }, agents),
    [session, lastPlan, plan.status, agents]
  )
  const showErrors = attempt?.stepId === stepId
  const blocker = workspaceSetupStepBlocker(stepId, { session, problems, plan, agents })
  const flagAttempt = (): void =>
    setAttempt((current) => ({
      stepId,
      count: (current?.stepId === stepId ? current.count : 0) + 1
    }))
  const { queued, ready, queue, cancel: cancelQueued } = useQueuedStepAction(plan.status)
  const goTo = (
    target: WorkspaceSetupStepId,
    options?: { skippedStepId?: WorkspaceSetupStepId; unskippedStepId?: WorkspaceSetupStepId }
  ): void => {
    setAttempt(null)
    setRefusal(null)
    cancelQueued()
    store().setWorkspaceSetupWizardStep(key, target, options)
  }
  const optional = OPTIONAL_WORKSPACE_SETUP_STEPS.has(stepId)
  const next = steps[index + 1]
  const waitForHost = (action: 'continue' | 'apply'): boolean => {
    if (plan.status !== 'pending' || !stepWaitsForHostFacts(stepId)) {
      return false
    }
    queue(
      action === 'apply'
        ? {
            action,
            stepId,
            shownSignature: plan.plan ? workspaceSetupPlanSignature(plan.plan) : null
          }
        : { action, stepId }
    )
    return true
  }
  const planAlert = (
    planStep: 'start' | 'rules',
    reason: PlanContinueRefusal,
    message?: string
  ): WizardAlert =>
    planContinueAlert(key, planStep, reason, {
      agentId: chat.view.chat?.agent ?? draft.agent.agentId,
      onContinueCurrent: () => void onContinue({ currentTable: true }),
      onSkip: () => onSkip(),
      onRetry: () => void onContinue(),
      ...(message ? { message } : {})
    })
  const onContinue = async (options: { currentTable?: boolean } = {}): Promise<void> => {
    if (waitForHost('continue')) {
      return
    }
    let current = session
    if (stepId === 'start' || stepId === 'rules') {
      setRefusal(null)
      const taken = await takeStepPlanOnContinue(key, stepId, chat.view, options)
      if (!taken.ok) {
        setRefusal(planAlert(stepId, taken.reason, taken.message))
        flagAttempt()
        return
      }
      current = store().workspaceSetupByWorkspace[key] ?? session
    }
    // Pasted clone URLs are part of the answer: Continue adds the valid lines and keeps the rejected ones.
    const pasted = stepId === 'repositories' ? pastedCloneEdits(current.draft) : []
    pasted.forEach(onEdit)
    const committed = pasted.reduce(applyMemberDraftEdit, current.draft)
    const committedSession = { ...current, draft: committed }
    const reason =
      committed === draft
        ? blocker
        : workspaceSetupStepBlocker(stepId, {
            session: committedSession,
            problems: workspaceSetupProblems(committedSession, plan, agents),
            plan,
            agents
          })
    if (reason) {
      flagAttempt()
      return
    }
    if (stepId === 'rules' && current.draft.rules.skipped) {
      onEdit({ kind: 'rules-skipped', skipped: false })
    }
    if (next) {
      goTo(next, optional ? { unskippedStepId: stepId } : undefined)
    }
  }
  const onSkip = (): void => {
    if (stepId === 'rules') {
      onEdit({ kind: 'rules-skipped', skipped: true })
    }
    if (next) {
      goTo(next, { skippedStepId: stepId })
    }
  }
  /** `shownSignature`: the plan on screen when a queued press was made; Apply runs only that plan. */
  const onApply = async (shownSignature?: string | null): Promise<void> => {
    if (shownSignature === undefined && waitForHost('apply')) {
      return
    }
    setApplyStarting(true)
    setRefusal(null)
    const outcome = await startReviewedApply(key, { plan, blocker, owner, shownSignature })
    setApplyStarting(false)
    if (outcome !== 'started') {
      setRefusal(outcome.refusal)
      flagAttempt()
    }
  }
  const handlers = useRef({ onApply, onContinue })
  useEffect(() => {
    handlers.current = { onApply, onContinue }
  })
  // A held press runs once the read ends, on the step it was made on, and only while this wizard is in front.
  useEffect(() => {
    if (!ready) {
      return
    }
    cancelQueued()
    if (!shown || ready.stepId !== stepId) {
      return
    }
    if (ready.action === 'apply') {
      void handlers.current.onApply(ready.shownSignature)
    } else {
      void handlers.current.onContinue()
    }
  }, [ready, shown, stepId, cancelQueued])
  const exits = wizardExits({
    view,
    session,
    rerun,
    onFinished,
    confirmDiscard: () => setCancelOpen(true)
  })
  const { finishRun, runInBackground } = exits
  const leave = (): void => {
    cancelQueued()
    exits.leave()
  }
  const openTerminal = (): void => openTerminalAtWorkspaceRoot(view.root, view.tabWorktreeId)

  const primary = wizardPrimaryAction(t, {
    run,
    stepId,
    busy: applyStarting || queued !== null,
    quiet: chat.describeFirst,
    onContinue: () => void onContinue(),
    onApply: () => void onApply(),
    onDone: () => finishRun(false),
    onRetryRun: () => void retryWorkspaceSetupApply(key, null)
  })

  const runState = run?.state ?? null
  useWizardStepFocus({
    shown,
    focusKey: `${stepId}:${runState}`,
    primaryRef,
    hasPrimary: primary !== null && !chat.describeFirst,
    composerTabId: chat.step === 'start' ? chat.tabId : null
  })
  const onKeyDown = wizardKeyDownHandler({ onEscape: leave, primary })

  const context: WorkspaceSetupSectionContext = {
    root,
    draft,
    facts: plan.facts,
    plan: plan.plan,
    problems,
    showErrors
  }
  const hostProblem = problems.find((problem) => problem.field === 'host')?.message ?? null
  const alert = showErrors
    ? wizardStepAlert(stepId, blocker, {
        problems,
        planCurrent: plan.status === 'current',
        refusal,
        onOpenRepositories: () => goTo('repositories')
      })
    : null

  return (
    <div
      ref={containerRef}
      onKeyDown={onKeyDown}
      data-workflow-page="project-setup-guided"
      data-setup-step-open={stepId}
      className="@container flex h-full min-h-0 bg-editor-surface"
    >
      <div className="hidden @3xl:flex">
        <WizardStepRail
          name={view.root.name}
          path={view.root.rootPath}
          steps={steps}
          currentStepId={stepId}
          reachedStepIds={session.wizard.reachedStepIds}
          skippedStepIds={session.wizard.skippedStepIds}
          locked={run !== null}
          onSelect={(target) => goTo(target)}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col @6xl:flex-row">
          <div className="min-h-0 flex-1 overflow-y-auto scrollbar-sleek">
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-8 py-6">
              <WizardHeader
                stepId={stepId}
                index={index}
                total={steps.length}
                running={run !== null}
                rerun={rerun}
                onCancel={() => setCancelOpen(true)}
                onLeave={leave}
              />
              <WizardNotices
                hostProblem={hostProblem}
                readError={run ? null : plan.error}
                onRetryRead={plan.reload}
                alert={alert}
                attempt={attempt?.count ?? 0}
              />
              {run ? (
                <ApplyRunView
                  workspaceKey={key}
                  run={run}
                  onScreen={shown}
                  owner={owner}
                  onRetry={(taskId) => void retryWorkspaceSetupApply(key, taskId)}
                  onSkip={(taskId) => void skipWorkspaceSetupTask(key, taskId)}
                  onOpenTerminal={openTerminal}
                />
              ) : (
                <WizardStepBody
                  workspaceKey={key}
                  chatView={chat.view}
                  stepId={stepId}
                  session={session}
                  context={context}
                  agents={agentsModel}
                  planPending={plan.status === 'pending'}
                  onEdit={onEdit}
                  onGoTo={(target) => goTo(target)}
                  onRescan={() => rescanWorkspaceSetup(key)}
                  onChooseKind={(kind) => {
                    setAttempt(null)
                    chooseWorkspaceSetupKind(key, kind)
                  }}
                  onOpenTerminal={openTerminal}
                />
              )}
            </div>
          </div>
          <SetupChatPanel
            workspaceKey={key}
            chat={chat}
            session={session}
            accountsHost={agentsModel.accountsHost}
            onGoTo={(target) => goTo(target)}
            onOpenTerminal={openTerminal}
          />
        </div>
        <WizardFooter
          primary={primary}
          primaryRef={primaryRef}
          runState={runState}
          onBack={!run && index > 0 ? () => goTo(steps[index - 1]) : null}
          onSkip={!run && optional ? onSkip : null}
          onRunInBackground={runInBackground}
          onCloseRun={() => finishRun(true)}
        />
      </div>
      <CancelSetupDialog
        open={cancelOpen}
        workspaceKey={key}
        rerun={rerun}
        onOpenChange={setCancelOpen}
        onCancelling={onFinished}
        onCancelled={() => {
          if (!rerun) {
            view.showItem('overview')
          }
        }}
      />
    </div>
  )
}
