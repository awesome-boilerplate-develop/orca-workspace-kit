import type React from 'react'
import { useEffect, useRef } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { motionSafeScrollBehavior } from '@/hooks/theme/usePrefersReducedMotion'
import type { WorkspaceSettingsChange } from '../../../../../../shared/workflow/workspace-settings-changes'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import type { SettingsReloadState } from './use-settings-model'

function useChangeLabel(): (change: WorkspaceSettingsChange) => string {
  const t = useTranslate()
  return (change) => {
    switch (change.kind) {
      case 'agent':
        return t('workflow.setup.settings.change.agent', 'Setup AI')
      case 'default-agent':
        return t('workflow.setup.settings.change.defaultAgent', 'default agent')
      case 'language':
        return t('workflow.setup.settings.change.language', 'language')
      case 'repo':
        return change.path
      case 'team-docs':
        return t('workflow.setup.settings.change.teamDocs', 'team knowledge')
      case 'repo-docs':
        return t('workflow.setup.settings.change.repoDocs', '{{repo}} knowledge', {
          repo: change.path
        })
      case 'rule-file':
        return change.file
      case 'rules':
        return t('workflow.setup.settings.change.rules', 'rules')
      case 'claude-import':
        return t('workflow.setup.settings.change.claudeImport', 'Claude import')
      case 'pending-clone-urls':
        return t('workflow.setup.settings.change.pasted', 'pasted clone URLs')
      case 'work-source':
        return t('workflow.setup.settings.change.workSource', 'Work Source')
      case 'skills':
        return t('workflow.setup.settings.change.skills', 'skills and subagents')
    }
  }
}

/**
 * `.workspace/instructions.md` changed on disk while the member edited: Apply, Organize and the guided setup wait.
 * Reload merges: what only one side changed is kept; a setting both changed needs the member's choice, and a file
 * now describing another workspace type leaves only Discard. Announced once; a refused press focuses it.
 */
export function SettingsExternalChangeNotice({
  state,
  focusRequest,
  onReload,
  onDiscard
}: {
  state: SettingsReloadState
  /** Bumped on each press refused for the outside edit. */
  focusRequest: number
  onReload: (prefer?: 'mine' | 'theirs') => void
  onDiscard: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const label = useChangeLabel()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (focusRequest > 0) {
      ref.current?.scrollIntoView({ block: 'nearest', behavior: motionSafeScrollBehavior() })
      ref.current?.focus({ preventScroll: true })
    }
  }, [focusRequest])
  const discard = (
    <Button type="button" size="sm" variant="ghost" onClick={onDiscard}>
      {t('workflow.setup.settings.discardMine', 'Discard my changes')}
    </Button>
  )
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      data-settings-external-change={state.kind}
      className="flex flex-col gap-2 rounded-lg border border-status-warning-border bg-status-warning-background px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <p className="text-sm text-status-warning-text">
        {state.kind === 'conflicts'
          ? t(
              'workflow.setup.settings.conflicts',
              'These settings changed both here and in the file: {{settings}}. Keep yours, or use the file’s?',
              { settings: state.conflicts.map(label).join(', ') }
            )
          : state.kind === 'incompatible'
            ? t(
                'workflow.setup.settings.incompatible',
                '{{file}} now describes another kind of workspace, so your changes no longer apply to it.',
                { file: WORKSPACE_INSTRUCTIONS_PATH }
              )
            : t(
                'workflow.setup.settings.externalNotice',
                '{{file}} changed on disk while you were editing. Apply changes waits so that change is not overwritten.',
                { file: WORKSPACE_INSTRUCTIONS_PATH }
              )}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {state.kind === 'conflicts' ? (
          <>
            <Button type="button" size="sm" variant="outline" onClick={() => onReload('mine')}>
              {t('workflow.setup.settings.keepMine', 'Keep mine')}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => onReload('theirs')}>
              {t('workflow.setup.settings.useTheirs', 'Use the file’s')}
            </Button>
          </>
        ) : state.kind === 'idle' ? (
          <Button type="button" size="sm" variant="outline" onClick={() => onReload()}>
            {t('workflow.setup.settings.reload', 'Reload and keep my changes')}
          </Button>
        ) : null}
        {discard}
      </div>
    </div>
  )
}
