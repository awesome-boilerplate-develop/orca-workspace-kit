import type React from 'react'
import { useMemo, useRef } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useAppStateViewActive } from '@/store/retained-views/app-state-view'
import type { WorkspaceInstructionsConfig } from '../../../../../shared/workspace-kit/workspace-instructions-config'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../../../../../shared/workspace-kit/workspace-managed-blocks'
import type { WorkspaceSettingsBaseline } from '../../../../../shared/workflow/workspace-setup-session'
import { WorkflowPage } from '../tab/WorkflowPage'
import type { WorkflowWorkspaceView } from '../tab/workflow-workspace-view'
import { resolveWorkspaceSetupRoot, type WorkspaceSetupRoot } from './engine/workspace-setup-root'
import { SettingsApplyBar } from './settings/SettingsApplyBar'
import { SettingsBody } from './settings/SettingsBody'
import { SETTINGS_TOPICS, settingsTopicTitle } from './settings/settings-topic-tabs'
import { useSettingsModel } from './settings/use-settings-model'
import { useSettingsTopics } from './settings/use-settings-topics'
import { useWorkspaceSettingsSeed } from './settings/use-workspace-settings-seed'
import { useShownOnScreen } from './wizard/use-shown-on-screen'

function SettingsPage({
  view,
  root,
  seed,
  shown,
  seedReading,
  onSeedRead,
  onOpenGuidedSetup
}: {
  view: WorkflowWorkspaceView
  root: WorkspaceSetupRoot
  seed: WorkspaceSettingsBaseline
  shown: boolean
  seedReading: boolean
  onSeedRead: (seed: WorkspaceSettingsBaseline) => void
  onOpenGuidedSetup: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const model = useSettingsModel({ view, root, seed, shown, onSeedRead, onOpenGuidedSetup })
  const topics = useSettingsTopics(view.root.key, model)
  const single = model.draft.kind === 'single-repo'
  const changedTopics = SETTINGS_TOPICS.filter((topic) => topics.changed.has(topic)).map(
    (topic) => ({ topic, title: settingsTopicTitle(topic, single, t) })
  )
  return (
    <WorkflowPage
      testId="project-setup-settings"
      density="settings"
      wide
      title={t('workflow.menu.projectSetup', 'Project Setup')}
      subtitle={t(
        'workflow.setup.settings.subtitle',
        '{{name}} is set up. Change any setting here, or update it step by step with the wizard; nothing is written until you apply.',
        { name: view.root.name }
      )}
      action={
        model.run ? null : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-settings-run-guided
            onClick={() => void model.openWizard('choose-ai')}
          >
            {t('workflow.setup.runAgain', 'Update with wizard')}
          </Button>
        )
      }
      footer={
        <SettingsApplyBar
          state={model.bar}
          changedTopics={changedTopics}
          onOpenTopic={topics.open}
          onDiscard={model.onDiscard}
          onApply={model.onApply}
          onBackToEditing={model.onBackToEditing}
        />
      }
    >
      <SettingsBody
        view={view}
        root={root}
        seed={seed}
        model={model}
        topics={topics}
        shown={shown}
        // With no edits yet, the forms wait while the file is re-read: they never start from an older version.
        holdForms={seedReading && model.session === null}
      />
    </WorkflowPage>
  )
}

/**
 * Project Setup after setup (add-workspace spec 3.11): every config as an inline form, reusing the wizard's editors.
 * Edits write nothing: they live in a `settings` session until Apply changes, which writes only what changed and
 * regenerates `.workspace/instructions.md`. Leaving the page keeps them (paused, like the wizard); Discard drops them
 * without asking and offers Undo.
 */
export function ProjectSetupSettingsPage({
  view,
  config,
  onOpenGuidedSetup
}: {
  view: WorkflowWorkspaceView
  /** The parsed file; a new read (snapshot reload) re-reads the seed. */
  config: WorkspaceInstructionsConfig
  onOpenGuidedSetup: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const key = view.root.key
  const viewRoot = view.root
  // Re-resolved when the store's root record for this key changes.
  const root = useMemo(() => (viewRoot ? resolveWorkspaceSetupRoot(key) : null), [key, viewRoot])
  const containerRef = useRef<HTMLDivElement>(null)
  const laidOut = useShownOnScreen(containerRef)
  const viewActive = useAppStateViewActive()
  const shown = laidOut && viewActive
  // Coming back to the page re-reads the file, so an edit made meanwhile in an editor tab is noticed.
  const seedState = useWorkspaceSettingsSeed(root, shown ? config : null)
  const { seed } = seedState
  return (
    <div ref={containerRef} className="h-full min-h-0">
      {root && seed ? (
        <SettingsPage
          view={view}
          root={root}
          seed={seed}
          shown={shown}
          seedReading={seedState.reading}
          onSeedRead={seedState.replace}
          onOpenGuidedSetup={onOpenGuidedSetup}
        />
      ) : (
        <WorkflowPage
          testId="project-setup-settings"
          density="settings"
          title={t('workflow.menu.projectSetup', 'Project Setup')}
          subtitle={view.root.name}
        >
          {root && seedState.error ? (
            <div className="flex flex-wrap items-center gap-2" role="alert">
              <p className="text-sm text-muted-foreground">
                {t(
                  'workflow.setup.settings.readFailed',
                  'Aurox could not read {{file}}: {{error}}',
                  {
                    file: WORKSPACE_INSTRUCTIONS_PATH,
                    error: seedState.error
                  }
                )}
              </p>
              <Button type="button" size="sm" variant="outline" onClick={seedState.reload}>
                {t('workflow.workspace.retry', 'Retry')}
              </Button>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
              {root ? <LoadingSpinner className="size-4" /> : null}
              {root
                ? t('workflow.setup.settings.loading', 'Reading the workspace settings…')
                : t('workflow.setup.apply.noRoot', 'Aurox cannot reach this workspace’s folder.')}
            </p>
          )}
        </WorkflowPage>
      )}
    </div>
  )
}
