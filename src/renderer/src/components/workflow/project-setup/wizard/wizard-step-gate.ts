// D19: why Continue cannot move on from a step yet. The button stays enabled; this text shows at the top instead.
// One source of problems: the shared draft checks on the current draft, the host's problems from a plan built for
// that same draft, and the Choose AI rule (an AI that is detected and not signed out).
import { translate } from '@/i18n/i18n'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import type { WorkspaceSetupPlanProblem } from '../../../../../../shared/workflow/workspace-setup-plan'
import { checkDraft } from '../../../../../../shared/workflow/workspace-setup-draft-checks'
import type {
  WorkspaceSetupSession,
  WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import { workSourceUnfinished } from '../../../../../../shared/workflow/workspace-setup-work-source'
import type { WorkspaceSetupPlanState } from '../engine/use-workspace-setup-plan'
import { SECTION_PROBLEM_FIELDS, sectionProblems } from '../sections/setup-section-props'
import type { WorkspaceSetupAgent } from '../sections/use-workspace-setup-agents'

/** Steps whose problems need host facts: they wait for a plan built for the current draft. */
const NEEDS_HOST_FACTS: ReadonlySet<WorkspaceSetupStepId> = new Set([
  'repository',
  'workspace-git',
  'local-files',
  'docs',
  'skills',
  'review-apply'
])

/** Whether a step's Continue (or Apply) must wait for a plan built for the current draft. */
export function stepWaitsForHostFacts(stepId: WorkspaceSetupStepId): boolean {
  return NEEDS_HOST_FACTS.has(stepId)
}

const STEP_FIELDS: Partial<Record<WorkspaceSetupStepId, readonly string[]>> = {
  'choose-ai': SECTION_PROBLEM_FIELDS.agent,
  repositories: SECTION_PROBLEM_FIELDS.repositories,
  repository: SECTION_PROBLEM_FIELDS.repository,
  'workspace-git': SECTION_PROBLEM_FIELDS.workspaceGit,
  'local-files': SECTION_PROBLEM_FIELDS.localFiles,
  rules: SECTION_PROBLEM_FIELDS.rules,
  skills: SECTION_PROBLEM_FIELDS.skills,
  docs: SECTION_PROBLEM_FIELDS.docs
}

function agentProblem(
  agentId: string | null,
  agents: readonly WorkspaceSetupAgent[] | null
): WorkspaceSetupPlanProblem | null {
  if (agents === null) {
    return null
  }
  if (agents.length === 0) {
    return {
      field: 'agent',
      message: translate(
        'workflow.setup.gate.agentGone',
        'No coding agent is available on this host now. Change AI: install or enable one, then Check again.'
      )
    }
  }
  const chosen = agents.find((agent) => agent.id === agentId)
  if (chosen?.usable) {
    return null
  }
  return {
    field: 'agent',
    message: chosen
      ? translate(
          'workflow.setup.gate.agentSignedOut',
          '{{agent}} is signed out. Sign in, or choose another AI.',
          { agent: getAgentLabel(chosen.id) }
        )
      : agents.some((agent) => agent.usable)
        ? translate('workflow.setup.gate.chooseAgent', 'Choose the AI that sets up this workspace.')
        : translate(
            'workflow.setup.gate.allSignedOut',
            'Every detected agent is signed out. Sign in to one, then Continue.'
          )
  }
}

/**
 * Every problem of the current draft, field-addressed: the shared draft checks run now, plus what only the host can
 * tell (its Git, exclude file, clone destinations, the type a scan confirmed), taken from a plan built for exactly
 * this draft. A plan for older answers adds nothing; steps that need host facts wait for a current one.
 */
export function workspaceSetupProblems(
  session: Pick<WorkspaceSetupSession, 'draft'> &
    Partial<Pick<WorkspaceSetupSession, 'settingsBaseline'>>,
  plan: Pick<WorkspaceSetupPlanState, 'plan' | 'status'>,
  agents: readonly WorkspaceSetupAgent[] | null
): WorkspaceSetupPlanProblem[] {
  const agent = agentProblem(session.draft.agent.agentId, agents)
  const draftProblems = checkDraft(session.draft, session.settingsBaseline?.draft).problems
  const known = new Set(draftProblems.map((problem) => `${problem.field}\0${problem.message}`))
  const hostOnly =
    plan.status === 'current'
      ? (plan.plan?.problems ?? []).filter(
          (problem) => !known.has(`${problem.field}\0${problem.message}`)
        )
      : []
  return [...(agent ? [agent] : []), ...draftProblems, ...hostOnly]
}

export type StepGateInput = {
  session: Pick<WorkspaceSetupSession, 'draft' | 'detection'>
  problems: readonly WorkspaceSetupPlanProblem[]
  plan: Pick<WorkspaceSetupPlanState, 'status' | 'error'>
  agents: readonly WorkspaceSetupAgent[] | null
}

function hostFactsBlocker(plan: StepGateInput['plan']): string | null {
  if (plan.status === 'pending') {
    return translate(
      'workflow.setup.gate.checking',
      'Aurox is still checking this folder on its host. Wait a moment, then Continue.'
    )
  }
  if (plan.status === 'error') {
    return translate(
      'workflow.setup.gate.readFailed',
      'Aurox could not read this workspace: {{error}} Retry, then Continue.',
      { error: plan.error ?? '' }
    )
  }
  return null
}

/** An empty folder with nothing planned yet: Start says how to get a first repository (D19). */
function startNeedsRepository(problems: readonly WorkspaceSetupPlanProblem[]): boolean {
  return problems.some((problem) => problem.field === 'repos')
}

export type WizardAlert = {
  text: string
  details: readonly string[]
  /** The ways forward named in the text, as buttons next to it. */
  actions?: readonly { label: string; run: () => void }[]
}

/** The D19 alert at the top of a step after a refused Continue or Apply: the blocker, else Apply's refusal. */
export function wizardStepAlert(
  stepId: WorkspaceSetupStepId,
  blocker: string | null,
  {
    problems,
    planCurrent,
    refusal,
    onOpenStep
  }: {
    problems: readonly WorkspaceSetupPlanProblem[]
    planCurrent: boolean
    refusal: WizardAlert | null
    onOpenStep: (stepId: 'repositories' | 'rules' | 'skills') => void
  }
): WizardAlert | null {
  if (!blocker) {
    return refusal
  }
  const details =
    stepId === 'review-apply' && planCurrent ? problems.map((problem) => problem.message) : []
  const action =
    stepId === 'start' && startNeedsRepository(problems)
      ? {
          label: translate(
            'workflow.setup.gate.openRepositories',
            'Add clone URLs on Repositories'
          ),
          run: () => onOpenStep('repositories')
        }
      : stepId === 'review-apply' && problems.some((problem) => problem.field.startsWith('rules.'))
        ? {
            label: translate('workflow.setup.gate.openRules', 'Go to Rules'),
            run: () => onOpenStep('rules')
          }
        : stepId === 'review-apply' &&
            problems.some((problem) => problem.field.startsWith('skills.'))
          ? {
              label: translate('workflow.setup.gate.openSkills', 'Go to Skills & subagents'),
              run: () => onOpenStep('skills')
            }
          : null
  return { text: blocker, details, ...(action ? { actions: [action] } : {}) }
}

export function workspaceSetupStepBlocker(
  stepId: WorkspaceSetupStepId,
  { session, problems, plan, agents }: StepGateInput
): string | null {
  if (stepId === 'choose-ai' || stepId === 'review-apply') {
    if (agents === null) {
      return translate(
        'workflow.setup.gate.agentsLoading',
        'Aurox is still looking for coding agents on this host. Wait a moment, then Continue.'
      )
    }
    if (agents.length === 0) {
      return translate(
        'workflow.setup.gate.noAgents',
        'Install and sign in to at least one coding agent, then Check again.'
      )
    }
  }
  if (stepId === 'start') {
    if (session.detection.status === 'inconclusive') {
      return translate(
        'workflow.setup.gate.kind',
        'Aurox could not finish scanning this folder, so the workspace type is not known. Rescan, or choose the type below.'
      )
    }
    return startNeedsRepository(problems)
      ? translate(
          'workflow.setup.gate.startNoRepos',
          'At least one repository is needed. Describe the workspace with the setup chat, or add clone URLs on Repositories.'
        )
      : null
  }
  if (stepId === 'work-source') {
    return workSourceUnfinished(session.draft)
      ? translate(
          'workflow.setup.gate.workSource',
          'Finish connecting the board, or choose Skip · connect later.'
        )
      : null
  }
  if (NEEDS_HOST_FACTS.has(stepId)) {
    const waiting = hostFactsBlocker(plan)
    if (waiting) {
      return waiting
    }
  }
  if (stepId === 'review-apply') {
    return problems.length > 0
      ? translate('workflow.setup.gate.problems', 'Fix these before applying:')
      : null
  }
  const own = sectionProblems(problems, STEP_FIELDS[stepId] ?? [])
  if (own.length === 0) {
    return null
  }
  if (own.length === 1 || stepId !== 'repositories') {
    return own[0].message
  }
  return translate('workflow.setup.gate.repoProblems', 'Fix the repositories marked below.')
}
