import type React from 'react'
import { useState } from 'react'
import { Loader2, MessageSquare, RefreshCw } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import type { WorkspaceSetupKind } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'

/**
 * 3.2 Start (multi-repo), Phase 1: the scan result with Rescan, and the explicit type choice when the scan could not
 * decide (D15). The setup chat takes the reserved area in Step 6.
 */
export function StartStep({
  session,
  onRescan,
  onChooseKind
}: {
  session: WorkspaceSetupSession
  onRescan: () => Promise<string | null>
  onChooseKind: (kind: WorkspaceSetupKind) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [rescanning, setRescanning] = useState(false)
  const repos = session.draft.repos.filter((repo) => !repo.clone)
  const inconclusive = session.detection.status === 'inconclusive'
  const agentId = session.draft.agent.agentId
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
              'workflow.setup.start.leadFound',
              'Orca scanned the folder first. Continue with what was found; nothing is cloned or written until you apply.'
            )
          : t(
              'workflow.setup.start.leadEmpty',
              'Orca scanned the folder first and found no repositories. Add them by clone URL on the next step; nothing is cloned or written until you apply.'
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
      <div
        className="flex items-center gap-2 rounded-lg border border-dashed border-border px-4 py-3 text-sm text-muted-foreground"
        data-setup-chat-placeholder
      >
        <MessageSquare className="size-4 shrink-0" aria-hidden />
        {t(
          'workflow.setup.start.chatLater',
          'Chatting with {{agent}} to describe the workspace arrives in a later build.',
          {
            agent:
              agentId && isTuiAgent(agentId)
                ? getAgentLabel(agentId)
                : t('workflow.setup.start.theAi', 'the setup AI')
          }
        )}
      </div>
    </div>
  )
}
