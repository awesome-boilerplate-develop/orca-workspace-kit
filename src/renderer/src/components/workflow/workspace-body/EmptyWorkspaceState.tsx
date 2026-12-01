import { useEffect, useState } from 'react'
import { Bot, FolderOpen, LayoutDashboard, Loader2, Settings2, TerminalSquare } from 'lucide-react'
import { useAppStore } from '@/store'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { HostRowIcon } from '@/components/host-picker/host-row-icon'
import { selectExecutionHostDisplayLabel } from '@/runtime/hosts/display/execution-host-display-label'
import {
  getRepoExecutionHostId,
  LOCAL_EXECUTION_HOST_ID
} from '../../../../../shared/execution-host/execution-host'
import { selectWorkflowItem } from '../tab/workflow-tab-open'
import { findWorkspaceTabRepo, workspaceTabName } from '../workspace-tabs/workspace-tab-membership'
import { selectWorkspaceTabSetupBadge } from '../workspace-tabs/workspace-tab-setup-badge'
import { WorkspaceShortcutList } from './WorkspaceShortcutList'
import {
  launchAgentFromEmptyWorkspace,
  openTerminalFromEmptyWorkspace
} from './workspace-empty-launch'

type RootAction = 'primary' | 'agent' | 'terminal'

// Styleguide: buttons disable at once; the spinner waits so a fast local action never flashes one.
const SPINNER_DELAY_MS = 200

/** One root action at a time; its icon turns into a spinner while a slow host answers. */
function usePendingRootAction(): {
  pending: RootAction | null
  spinning: RootAction | null
  run: (action: RootAction, start: () => Promise<unknown>) => void
} {
  const [pending, setPending] = useState<RootAction | null>(null)
  const [spinning, setSpinning] = useState<RootAction | null>(null)
  useEffect(() => {
    if (!pending) {
      setSpinning(null)
      return undefined
    }
    const timer = setTimeout(() => setSpinning(pending), SPINNER_DELAY_MS)
    return () => clearTimeout(timer)
  }, [pending])
  const run = (action: RootAction, start: () => Promise<unknown>): void => {
    if (pending) {
      return
    }
    setPending(action)
    void start().finally(() => setPending(null))
  }
  return { pending, spinning, run }
}

/** A tab whose repo has not loaded yet (a paired server still answering): say so instead of a blank body. */
function WorkspaceLoading(): React.JSX.Element {
  const t = useTranslate()
  return (
    <div
      className="flex flex-1 items-center justify-center p-8"
      data-workspace-empty-body="loading"
      role="status"
    >
      <div className="flex max-w-md flex-col items-center gap-3 text-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden />
        <p className="text-sm text-muted-foreground">
          {t(
            'workflow.emptyBody.loading',
            'Loading this workspace. It appears when its host answers.'
          )}
        </p>
      </div>
    </div>
  )
}

/** State B: a workspace tab is selected but nothing is open in its body. */
export function EmptyWorkspaceState({ workspaceKey }: { workspaceKey: string }): React.JSX.Element {
  const t = useTranslate()
  const repo = useAppStore((s) => findWorkspaceTabRepo(s.repos, workspaceKey))
  const hostId = repo ? getRepoExecutionHostId(repo) : LOCAL_EXECUTION_HOST_ID
  const hostLabel = useAppStore((s) =>
    hostId === LOCAL_EXECUTION_HOST_ID ? null : selectExecutionHostDisplayLabel(s, hostId)
  )
  // Not set up, paused, or Applying: Project Setup is where it continues.
  const needsSetup = useAppStore((s) => selectWorkspaceTabSetupBadge(s, workspaceKey) !== null)
  const { pending, spinning, run } = usePendingRootAction()
  if (!repo) {
    return <WorkspaceLoading />
  }
  const icon = (action: RootAction, Icon: typeof Bot): React.JSX.Element =>
    spinning === action ? <Loader2 className="animate-spin" /> : <Icon />
  return (
    <div
      className="flex flex-1 items-center justify-center p-8"
      data-workspace-empty-body="workspace"
      data-workspace-needs-setup={needsSetup ? '' : undefined}
    >
      <div className="flex w-full max-w-md flex-col items-center gap-3 text-center">
        <FolderOpen className="size-8 text-muted-foreground" aria-hidden />
        <h2 className="text-base font-semibold text-foreground">{workspaceTabName(repo)}</h2>
        <p className="max-w-full break-all font-mono text-xs text-muted-foreground">{repo.path}</p>
        {hostLabel ? (
          <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
            <HostRowIcon hostId={hostId} className="size-3 shrink-0" />
            <span className="truncate">{hostLabel}</span>
          </p>
        ) : null}
        <p className="text-sm text-muted-foreground">
          {t('workflow.emptyBody.workspaceDescription', 'No tabs are open in this workspace.')}
        </p>
        <Button
          className="mt-2"
          autoFocus
          disabled={pending !== null}
          onClick={() =>
            run('primary', () =>
              selectWorkflowItem(workspaceKey, needsSetup ? 'project-setup' : 'overview')
            )
          }
        >
          {icon('primary', needsSetup ? Settings2 : LayoutDashboard)}
          {needsSetup
            ? t('workflow.emptyBody.finishSetup', 'Finish setup')
            : t('workflow.emptyBody.openOverview', 'Open Overview')}
        </Button>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="secondary"
            disabled={pending !== null}
            onClick={() => run('agent', () => launchAgentFromEmptyWorkspace(workspaceKey))}
          >
            {icon('agent', Bot)}
            {t('workflow.emptyBody.newAgent', 'New agent at root')}
          </Button>
          <Button
            variant="secondary"
            disabled={pending !== null}
            onClick={() => run('terminal', () => openTerminalFromEmptyWorkspace(workspaceKey))}
          >
            {icon('terminal', TerminalSquare)}
            {t('workflow.emptyBody.newTerminal', 'New terminal at root')}
          </Button>
        </div>
        <WorkspaceShortcutList />
      </div>
    </div>
  )
}
