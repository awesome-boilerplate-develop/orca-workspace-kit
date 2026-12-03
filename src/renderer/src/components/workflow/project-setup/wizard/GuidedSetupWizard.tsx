import type React from 'react'
import { useEffect, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { normalizeRuntimePathForComparison } from '../../../../../../shared/file-access/cross-platform-path'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkflowWorkspaceView } from '../../tab/workflow-workspace-view'
import { resolveWorkspaceSetupRoot } from '../engine/workspace-setup-root'
import { ensureGuidedSetupRerun, ensureGuidedWorkspaceSetup } from '../engine/workspace-setup-start'
import { WizardScreen } from './WizardScreen'

function useLiveSession(workspaceKey: string, rootPath: string): WorkspaceSetupSession | null {
  const session = useAppStore((s) => s.workspaceSetupByWorkspace[workspaceKey] ?? null)
  // A session saved for another folder (relocated root) does not describe this one; a settings session belongs to
  // the settings page until it hands it over.
  return session?.mode === 'guided' &&
    normalizeRuntimePathForComparison(session.rootPath) ===
      normalizeRuntimePathForComparison(rootPath)
    ? session
    : null
}

/** How this screen may start a session: a fresh setup, a rerun seeded from the saved settings, or never by itself. */
export type GuidedSetupStart = 'fresh' | 'rerun' | null

/**
 * Guided Project Setup (D17, spec 3): the rail, one step at a time, Back / Skip step / Continue, and Review & Apply.
 * Answers persist per workspace through the 5A store actions; leaving the tab or Finish later pauses (nothing written).
 * A session that this screen showed and that then went away (Apply finished, Cancel, Close) is never replaced by a
 * fresh one on its own: the page moves on to the settings view, or the member starts again.
 */
export function GuidedSetupWizard({
  view,
  start,
  onFinished
}: {
  view: WorkflowWorkspaceView
  start: GuidedSetupStart
  /** Done, Close after Apply, Cancel, or closing a rerun: the page falls back to its settings view. */
  onFinished: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const key = view.root.key
  const session = useLiveSession(key, view.root.rootPath)
  const viewRoot = view.root
  // Re-resolved when the store's root record for this key changes.
  const root = useMemo(() => (viewRoot ? resolveWorkspaceSetupRoot(key) : null), [key, viewRoot])
  const instructionsPresent = useAppStore(
    (s) => s.workspaceInstructionsPresenceByWorkspace[key] === true
  )
  const [starting, setStarting] = useState(false)
  // Set once a session was on this screen, or the member closed it: its absence then means "finished".
  const [stopped, setStopped] = useState(false)
  const hasSession = session !== null
  const [seen, setSeen] = useState(false)
  if (hasSession && !seen) {
    setSeen(true)
  }
  const [startError, setStartError] = useState<string | null>(null)
  const [startAttempt, setStartAttempt] = useState(0)
  const mayStart =
    start !== null &&
    !stopped &&
    !seen &&
    startError === null &&
    !(start === 'fresh' && instructionsPresent)
  useEffect(() => {
    if (hasSession || !root || !mayStart) {
      return
    }
    setStarting(true)
    const begin = start === 'rerun' ? ensureGuidedSetupRerun : ensureGuidedWorkspaceSetup
    // A host that fails the read (or the scan) gets a message and Retry, never an endless spinner.
    void begin(key)
      .catch((error: unknown) =>
        setStartError(error instanceof Error ? error.message : String(error))
      )
      .finally(() => setStarting(false))
  }, [hasSession, key, mayStart, root, start, startAttempt])
  // A session this screen showed went away (Apply done in the background, Cancel, Close): the page moves on.
  const finishedElsewhere = seen && !hasSession
  useEffect(() => {
    if (finishedElsewhere) {
      onFinished()
    }
  }, [finishedElsewhere, onFinished])
  if (startError !== null && !session) {
    return (
      <div
        data-workflow-page="project-setup-guided"
        data-setup-start-error=""
        className="flex h-full flex-col items-center justify-center gap-3 bg-editor-surface"
      >
        <p className="max-w-md text-center text-sm text-muted-foreground" role="alert">
          {t('workflow.setup.startFailed', 'Aurox could not start setup here: {{error}}', {
            error: startError
          })}
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setStartError(null)
            setStartAttempt((value) => value + 1)
          }}
        >
          {t('workflow.workspace.retry', 'Retry')}
        </Button>
      </div>
    )
  }
  if (!session && (stopped || seen)) {
    return (
      <div
        data-workflow-page="project-setup-guided"
        data-setup-stopped=""
        className="flex h-full flex-col items-center justify-center gap-3 bg-editor-surface"
      >
        <p className="text-sm text-muted-foreground" role="status">
          {instructionsPresent
            ? t('workflow.setup.applied', 'Setup is applied. Opening the workspace settings…')
            : t('workflow.setup.stopped', 'Setup is closed. Nothing more is written.')}
        </p>
        {instructionsPresent ? null : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setStopped(false)
              setSeen(false)
            }}
          >
            {t('workflow.setup.startAgain', 'Start setup again')}
          </Button>
        )}
      </div>
    )
  }
  if (!session || !root) {
    return (
      <div
        data-workflow-page="project-setup-guided"
        className="flex h-full items-center justify-center bg-editor-surface"
      >
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          {starting || root ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {root
            ? t('workflow.setup.starting', 'Scanning the folder…')
            : t('workflow.setup.apply.noRoot', 'Aurox cannot reach this workspace’s folder.')}
        </p>
      </div>
    )
  }
  return (
    <WizardScreen
      view={view}
      root={root}
      session={session}
      rerun={start === 'rerun'}
      onFinished={() => {
        setStopped(true)
        onFinished()
      }}
    />
  )
}
