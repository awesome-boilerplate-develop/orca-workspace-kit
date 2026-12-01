import type React from 'react'
import { useState } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { WorkspaceSetupKind } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { SetupPlanNotes } from '../setup-chat/SetupPlanNotes'

/**
 * 3.2 Start (multi-repo): the scan result with Rescan, the explicit type choice when the scan could not decide (D15),
 * and what the last Review plan kept back. The setup chat itself sits beside the step (SetupChatPanel).
 */
export function StartStep({
  session,
  onRescan,
  onChooseKind,
  onAcceptNote
}: {
  session: WorkspaceSetupSession
  onRescan: () => Promise<string | null>
  onChooseKind: (kind: WorkspaceSetupKind) => void
  onAcceptNote: (index: number) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [rescanning, setRescanning] = useState(false)
  // Only folders the scan found: a chat row for a folder not on disk is not a scan result.
  const repos = session.draft.repos.filter((repo) => repo.onDisk === true && !repo.clone)
  const inconclusive = session.detection.status === 'inconclusive'
  const rescan = (): Promise<void> => {
    setRescanning(true)
    return onRescan()
      .then(() => undefined)
      .finally(() => setRescanning(false))
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {repos.length > 0
          ? t(
              'workflow.setup.start.leadFoundChat',
              'Orca scanned the folder first. Continue with what was found, or ask the setup chat to add more; nothing is cloned or written until you apply.'
            )
          : t(
              'workflow.setup.start.leadEmptyChat',
              'Orca scanned the folder first and found no repositories. Describe the workspace in the setup chat (links, branches, what each repository is for), or add clone URLs on the next step; nothing is cloned or written until you apply.'
            )}
      </p>
      <div
        className="flex flex-col gap-2 rounded-lg border border-border px-4 py-3"
        data-setup-scan
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={repos.length > 0 ? 'outline' : 'secondary'}>
            {t('workflow.setup.start.scan', 'Scan')}
          </Badge>
          <span className="min-w-0 flex-1 text-sm" role="status">
            {rescanning
              ? t('workflow.setup.start.scanning', 'Scanning…')
              : t(
                  'workflow.setup.start.found',
                  'Found {{count}} Git repositories under the root.',
                  {
                    count: repos.length
                  }
                )}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={rescanning}
            onClick={() => void rescan()}
          >
            {rescanning ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <RefreshCw aria-hidden />
            )}
            {t('workflow.setup.rescan', 'Rescan')}
          </Button>
        </div>
        {repos.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {repos.map((repo) => (
              <li
                key={repo.path}
                className="rounded-md border border-border px-1.5 py-0.5 font-mono text-xs"
              >
                {repo.path}
              </li>
            ))}
          </ul>
        ) : null}
        {inconclusive ? (
          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <p className="text-sm text-status-warning-text">
              {session.detection.message ??
                t(
                  'workflow.setup.start.inconclusive',
                  'The scan could not decide the workspace type.'
                )}
            </p>
            <ToggleGroup
              type="single"
              variant="chip"
              size="xs"
              spacing={1}
              className="justify-start"
              aria-label={t('workflow.setup.start.kindLabel', 'Workspace type')}
              onValueChange={(kind) => {
                if (kind === 'multi-repo' || kind === 'single-repo') {
                  onChooseKind(kind)
                }
              }}
            >
              <ToggleGroupItem value="multi-repo">
                {t('workflow.setup.start.multi', 'Multi-repo: a folder of repositories')}
              </ToggleGroupItem>
              <ToggleGroupItem value="single-repo">
                {t('workflow.setup.start.single', 'Single repo: this folder is the repository')}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        ) : null}
      </div>
      <SetupPlanNotes notes={session.chat?.setupPlanNotes ?? []} onAccept={onAcceptNote} />
    </div>
  )
}
