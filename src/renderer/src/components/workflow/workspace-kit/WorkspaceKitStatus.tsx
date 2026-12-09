import type React from 'react'
import { TriangleAlert } from 'lucide-react'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { readNewAgentTabDefault } from '@/components/terminal/keyboard-shortcuts/terminal-agent-tab-shortcut'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../../../../../shared/workspace-kit/workspace-managed-blocks'
import type { WorkflowWorkspaceView } from '../tab/workflow-workspace-view'
import { PERSONAL_DOCS_DIR } from './workspace-kit-snapshot'
import { defaultAgentSummary, workspaceGitSummary } from './workspace-kit-summary'
import { openWorkspaceRootFile } from './workspace-root-actions'

/** Why personal docs can't open; null when they can. Nothing is created here: Project Setup makes the folder. */
export function usePersonalDocsBlockedReason(view: WorkflowWorkspaceView): string | null {
  const t = useTranslate()
  const folder = `${PERSONAL_DOCS_DIR}/`
  switch (view.snapshot?.personalDocs) {
    case undefined:
      return t('workflow.docs.checking', 'Checking for {{folder}}…', { folder })
    case 'present':
      return null
    case 'missing':
      return t('workflow.docs.missing', 'No {{folder}} folder yet. Project Setup creates it.', {
        folder
      })
    case 'not-directory':
      return t('workflow.docs.notFolder', '{{name}} is a file, not a folder.', {
        name: PERSONAL_DOCS_DIR
      })
    case 'unavailable':
      return t('workflow.docs.unavailable', "Couldn't check {{folder}} on this workspace's host.", {
        folder
      })
  }
}

export function useDefaultAgentSummary(
  view: WorkflowWorkspaceView,
  defaultAgent: string | null
): string {
  const t = useTranslate()
  const inherited = useAppStore((s) =>
    defaultAgent === 'inherit' ? readNewAgentTabDefault(s, view.root.rootWorktreeId) : null
  )
  return defaultAgentSummary(defaultAgent ?? 'inherit', inherited, t)
}

/** The Git line and its backup reminder, as inline content so it can sit in a row description. */
export function WorkspaceGitText({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element {
  const t = useTranslate()
  const git = workspaceGitSummary(view.root.repo, t)
  return (
    <>
      <span className="block break-all">{git.text}</span>
      {git.reminder ? <WarningText inline>{git.reminder}</WarningText> : null}
    </>
  )
}

export function RetryButton({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element {
  const t = useTranslate()
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={view.reloading}
      onClick={view.reload}
    >
      {view.reloading ? <LoadingSpinner className="size-3.5" /> : null}
      {t('workflow.workspace.retry', 'Retry')}
    </Button>
  )
}

/** A warning line; `inline` renders spans so it can sit inside a row description paragraph. */
export function WarningText({
  children,
  inline
}: {
  children: React.ReactNode
  inline?: boolean
}): React.JSX.Element {
  const Line = inline ? 'span' : 'p'
  return (
    <Line className="mt-1 flex items-start gap-1.5 text-xs text-status-warning-text">
      <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0 break-words">{children}</span>
    </Line>
  )
}

/** Why the workspace can't show its configuration: no file yet, a broken file, or a host that did not answer. */
export function WorkspaceInstructionsNote({
  view,
  hideMissing
}: {
  view: WorkflowWorkspaceView
  hideMissing?: boolean
}): React.JSX.Element | null {
  const t = useTranslate()
  const instructions = view.snapshot?.instructions
  if (!instructions || instructions.status === 'ready') {
    return null
  }
  if (instructions.status === 'missing') {
    return hideMissing ? null : (
      <p className="text-xs text-muted-foreground">
        {t(
          'workflow.workspace.notSetUp',
          'Not set up yet. Project Setup lists the repositories, rules and knowledge here.'
        )}
      </p>
    )
  }
  if (instructions.status === 'unavailable') {
    return (
      <div role="alert" className="space-y-2">
        <WarningText>
          {t(
            'workflow.workspace.unavailable',
            "Couldn't read {{file}} from this workspace's host, so its setup is unknown: {{message}}",
            { file: WORKSPACE_INSTRUCTIONS_PATH, message: instructions.message }
          )}
        </WarningText>
        <RetryButton view={view} />
      </div>
    )
  }
  return (
    <div role="alert" className="space-y-2">
      <WarningText>
        {t(
          'workflow.workspace.invalid',
          '{{file}} has a problem ({{error}}). Fix the file; setup will not overwrite it.',
          { file: WORKSPACE_INSTRUCTIONS_PATH, error: instructions.detail ?? instructions.error }
        )}
      </WarningText>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            openWorkspaceRootFile(view.root, view.tabWorktreeId, WORKSPACE_INSTRUCTIONS_PATH)
          }
        >
          {t('workflow.workspace.openInstructions', 'Open instructions.md')}
        </Button>
        <RetryButton view={view} />
      </div>
    </div>
  )
}
