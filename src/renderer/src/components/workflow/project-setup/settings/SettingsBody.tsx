import type React from 'react'
import { useEffect, useRef } from 'react'
import { claudeCheckInput } from '../../../../../../shared/workflow/workspace-setup-host-ops'
import { checkClaudeAgentsImport } from '../../../../../../shared/workspace-kit/claude-agents-import'
import type { WorkflowWorkspaceView } from '../../tab/workflow-workspace-view'
import {
  chooseWorkspaceSettingsClaudeImport,
  rescanWorkspaceSettings
} from '../engine/workspace-settings-session'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'
import type { WorkspaceSettingsBaseline } from '../../../../../../shared/workflow/workspace-setup-session'
import { setupUndoContext } from '../sections/SetupUndoControls'
import type { WorkspaceSetupSectionContext } from '../sections/setup-section-props'
import { openTerminalAtWorkspaceRoot } from '../workspace-root-terminal'
import { WizardNotices } from '../wizard/WizardNotices'
import { SettingsApplyRun } from './SettingsApplyRun'
import { SettingsExternalChangeNotice } from './SettingsExternalChangeNotice'
import { SettingsGroups } from './SettingsGroups'
import type { SettingsModel } from './use-settings-model'

/**
 * The settings page's scrolling part: notices at the top, then either the forms or, while changes apply, the run.
 * Focus follows the swap (forms ↔ run), so keyboard and screen-reader users are never left on a removed control.
 */
export function SettingsBody({
  view,
  root,
  seed,
  model,
  shown,
  holdForms
}: {
  view: WorkflowWorkspaceView
  root: WorkspaceSetupRoot
  seed: WorkspaceSettingsBaseline
  model: SettingsModel
  shown: boolean
  /** The forms take no input while the file they show is being read again. */
  holdForms: boolean
}): React.JSX.Element {
  const key = view.root.key
  const { draft, plan, run } = model
  const bodyRef = useRef<HTMLDivElement>(null)
  const running = run !== null
  const wasRunning = useRef(running)
  useEffect(() => {
    if (wasRunning.current !== running && shown) {
      bodyRef.current?.focus({ preventScroll: true })
    }
    wasRunning.current = running
  }, [running, shown])
  const onOpenTerminal = (): void => openTerminalAtWorkspaceRoot(view.root, view.tabWorktreeId)
  const context: WorkspaceSetupSectionContext = {
    root,
    draft,
    facts: plan.facts,
    plan: plan.plan,
    problems: model.problems,
    showErrors: model.showErrors,
    undo: setupUndoContext(key, model.session?.settingsBaseline?.draft ?? seed.draft)
  }
  const recorded = draft.agentInstructions
  const agentInstructions =
    recorded.claudeCheck || !plan.facts
      ? recorded
      : {
          ...recorded,
          claudeCheck: checkClaudeAgentsImport(claudeCheckInput(plan.facts.claude.files)),
          claudeVersion: plan.facts.claude.version
        }
  return (
    <div ref={bodyRef} tabIndex={-1} className="flex flex-col gap-6 pb-4 outline-none">
      <WizardNotices
        hostProblem={model.problems.find((problem) => problem.field === 'host')?.message ?? null}
        readError={run ? null : plan.error}
        onRetryRead={plan.reload}
        alert={model.alert}
        attempt={model.attempt}
      />
      {model.externalChange ? (
        <SettingsExternalChangeNotice
          state={model.reloadState}
          focusRequest={model.externalAttempt}
          onReload={model.onReload}
          onDiscard={model.onDiscard}
        />
      ) : null}
      {run ? (
        <SettingsApplyRun
          workspaceKey={key}
          run={run}
          shown={shown}
          owner={model.owner}
          onOpenTerminal={onOpenTerminal}
        />
      ) : (
        <div className="contents" inert={holdForms} aria-busy={holdForms || undefined}>
          <SettingsGroups
            view={view}
            context={context}
            agents={model.agents}
            onEdit={model.onEdit}
            onRescan={() => rescanWorkspaceSettings(key, seed)}
            onOpenTerminal={onOpenTerminal}
            openWizard={model.openWizard}
            agentInstructions={agentInstructions}
            onAgentInstructionsEdit={(edit) => {
              if (edit.kind === 'claude-import' && plan.facts) {
                chooseWorkspaceSettingsClaudeImport(key, seed, plan.facts, edit.add)
              } else {
                model.onEdit(edit)
              }
            }}
          />
        </div>
      )}
    </div>
  )
}
