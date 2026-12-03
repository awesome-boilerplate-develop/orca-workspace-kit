import type React from 'react'
import { RefreshCw } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { getRepoRoutingConnectionId } from '../../../../../../shared/execution-host/execution-host'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupSectionProps } from './setup-section-props'
import { fieldProblem } from './setup-section-props'
import { AgentChoiceCards } from './AgentChoiceCards'
import { AgentInstallList } from './AgentInstallList'
import { AgentSelectField } from './AgentSelectField'
import { openAgentSignIn } from './workspace-setup-agent-sign-in'
import type { WorkspaceSetupAgents } from './use-workspace-setup-agents'

/**
 * 3.1 Choose AI: the enabled agents Orca detects on the root's host as cards (Claude and Codex with the sign-in
 * Orca knows there: signed out cannot be chosen, Sign in opens Orca's flow on that host), and the not-installed
 * agents with their installer. Only picks the setup chat's AI; Orca's own agent settings are never touched. The
 * caller owns `agents` (one detection per screen) and the terminal at the root.
 */
export function AgentSection({
  value,
  onEdit,
  context,
  agents: model,
  onOpenTerminal,
  layout = 'cards'
}: WorkspaceSetupSectionProps<WorkspaceSetupDraft['agent']> & {
  agents: WorkspaceSetupAgents
  onOpenTerminal: () => void
  /** `select`: one field instead of the card grid (settings page). */
  layout?: 'cards' | 'select'
}): React.JSX.Element {
  const t = useTranslate()
  const {
    agents,
    orcaDefault,
    notInstalled,
    checking,
    refresh,
    hostPlatform,
    accountsHost,
    agentSettingsHost
  } = model
  if (agents === null) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <LoadingSpinner className="size-4" />
        {t('workflow.setup.ai.detecting', 'Looking for coding agents on this host…')}
      </p>
    )
  }
  const remoteHost =
    context.root.runtimeEnvironmentId !== null ||
    getRepoRoutingConnectionId(context.root.repo) !== null
  const installList = (
    <AgentInstallList
      entries={notInstalled}
      noneUsable={!agents.some((agent) => agent.usable)}
      remoteHost={remoteHost}
      hostPlatform={hostPlatform}
      settingsHost={agentSettingsHost}
    />
  )
  const error = fieldProblem(context, 'agent')
  // Orca observes accounts here and on paired servers; elsewhere (SSH, WSL) sign in on the host.
  const signIn = (agentId: string): void =>
    accountsHost
      ? openAgentSignIn(agentId === 'claude' ? 'claude' : 'codex', accountsHost)
      : onOpenTerminal()
  if (layout === 'select') {
    return agents.length === 0 ? (
      installList
    ) : (
      <AgentSelectField
        value={value}
        onEdit={onEdit}
        agents={agents}
        orcaDefault={orcaDefault}
        error={error}
        checking={checking}
        onCheckAgain={refresh}
        onSignIn={signIn}
      />
    )
  }
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted-foreground">
        {t(
          'workflow.setup.ai.intro',
          'Pick the AI that runs the setup chat for this workspace. Only this step uses it; your Aurox agents and their settings stay as they are.'
        )}
      </p>
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            {remoteHost
              ? t('workflow.setup.ai.detectedRemote', 'Detected on this host')
              : t('workflow.setup.ai.detected', 'Detected on this computer')}
            <span className="tabular-nums text-muted-foreground/70">{agents.length}</span>
          </h3>
          <Button type="button" size="xs" variant="ghost" disabled={checking} onClick={refresh}>
            {checking ? <LoadingSpinner /> : <RefreshCw aria-hidden />}
            {t('workflow.setup.ai.refresh', 'Refresh')}
          </Button>
        </div>
        {agents.length > 0 ? (
          <AgentChoiceCards
            value={value}
            onEdit={onEdit}
            agents={agents}
            error={error}
            onSignIn={signIn}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            {t('workflow.setup.ai.noneDetected', 'No coding agent detected yet.')}
          </p>
        )}
      </section>
      {installList}
    </div>
  )
}
