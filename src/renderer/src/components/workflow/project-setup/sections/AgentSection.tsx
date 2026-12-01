import type React from 'react'
import { useId } from 'react'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Switch } from '@/components/ui/switch'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { getUsageProviderAccountsSectionId } from '@/components/status-bar/usage/usage-provider-settings-target'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { getRepoRoutingConnectionId } from '../../../../../../shared/execution-host/execution-host'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupSectionProps } from './setup-section-props'
import { fieldProblem } from './setup-section-props'
import { AgentInstallGuide } from './AgentInstallGuide'
import { AgentSelectField } from './AgentSelectField'
import { AgentStatus, useDefaultAgentSwitchText } from './AgentStatusText'
import type { WorkspaceSetupAgents } from './use-workspace-setup-agents'

/** Orca's own sign-in flow for this agent, on the workspace's host (Settings › AI Provider Accounts there). */
function openAgentSignIn(agent: 'claude' | 'codex', host: RuntimeClientTarget | null): void {
  const { openSettingsTarget, openSettingsPage } = useAppStore.getState()
  openSettingsTarget({
    pane: 'accounts',
    repoId: null,
    sectionId: getUsageProviderAccountsSectionId(agent) ?? undefined,
    ...(host?.kind === 'environment' ? { hostScope: host, intent: 'native-accounts' as const } : {})
  })
  openSettingsPage()
}

/** The default-agent switch (3.1, repeated on Review & Apply). */
export function WorkspaceDefaultAgentSwitch({
  value,
  onEdit
}: Pick<
  WorkspaceSetupSectionProps<WorkspaceSetupDraft['agent']>,
  'value' | 'onEdit'
>): React.JSX.Element | null {
  const id = useId()
  const text = useDefaultAgentSwitchText(value)
  if (!text) {
    return null
  }
  return (
    <div className="flex items-start gap-3">
      <Switch
        id={id}
        checked={value.useAsWorkspaceDefault}
        onCheckedChange={(checked) =>
          onEdit({ kind: 'agent', agent: { ...value, useAsWorkspaceDefault: checked } })
        }
      />
      <div className="flex flex-col gap-0.5">
        <Label htmlFor={id} variant="dialog">
          {text.label}
        </Label>
        <p className="text-xs text-muted-foreground">{text.description}</p>
      </div>
    </div>
  )
}

/**
 * 3.1 Choose AI: the enabled agents detected on the root's host, Orca's default marked, Claude and Codex with the
 * sign-in Orca knows there (signed out cannot be chosen; Sign in opens Orca's flow on that host), and the install
 * guide when none is found. The caller owns `agents` (one detection per screen) and the terminal at the root.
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
  /** `select`: one field instead of the card list (settings page). */
  layout?: 'cards' | 'select'
}): React.JSX.Element {
  const t = useTranslate()
  const { agents, orcaDefault, checking, refresh, hostPlatform, accountsHost, agentSettingsHost } =
    model
  const errorId = useId()
  if (agents === null) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <LoadingSpinner className="size-4" />
        {t('workflow.setup.ai.detecting', 'Looking for coding agents on this host…')}
      </p>
    )
  }
  if (agents.length === 0) {
    return (
      <AgentInstallGuide
        remoteHost={
          context.root.runtimeEnvironmentId !== null ||
          getRepoRoutingConnectionId(context.root.repo) !== null
        }
        hostPlatform={hostPlatform}
        settingsHost={agentSettingsHost}
        checking={checking}
        onCheckAgain={refresh}
        onOpenTerminal={onOpenTerminal}
      />
    )
  }
  const error = fieldProblem(context, 'agent')
  // Orca observes accounts here and on paired servers; elsewhere (SSH, WSL) sign in on the host.
  const signIn = (agentId: string): void =>
    accountsHost
      ? openAgentSignIn(agentId === 'claude' ? 'claude' : 'codex', accountsHost)
      : onOpenTerminal()
  if (layout === 'select') {
    return (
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
    <div className="flex flex-col gap-4">
      <RadioGroup
        aria-label={t('workflow.setup.ai.listLabel', 'Setup AI')}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        value={value.agentId ?? ''}
        onValueChange={(agentId) => onEdit({ kind: 'agent', agent: { ...value, agentId } })}
      >
        {agents.map((agent) => (
          <div key={agent.id} className="flex items-center gap-2">
            <RadioGroupItem
              value={agent.id}
              variant="card"
              disabled={!agent.usable}
              data-setup-agent={agent.id}
              data-sign-in={agent.signIn}
              className="min-w-0 flex-1"
              // Enter picks this agent (Radix radios ignore it); it never presses the wizard's Continue.
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  onEdit({ kind: 'agent', agent: { ...value, agentId: agent.id } })
                }
              }}
            >
              <span className="flex w-full items-center gap-3">
                <AgentIcon agent={agent.id} size={16} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {getAgentLabel(agent.id)}
                </span>
                {agent.id === orcaDefault ? (
                  <Badge variant="outline">
                    {t('workflow.setup.ai.orcaDefault', 'Orca default')}
                  </Badge>
                ) : null}
                <AgentStatus agent={agent} />
              </span>
            </RadioGroupItem>
            {/* Every row keeps the slot so the cards line up. */}
            <div className="flex w-24 shrink-0 justify-end">
              {(agent.id === 'claude' || agent.id === 'codex') && agent.signIn !== 'signed-in' ? (
                <Button
                  type="button"
                  size="sm"
                  variant={agent.signIn === 'signed-out' ? 'outline' : 'ghost'}
                  aria-label={t('workflow.setup.ai.signInNamed', 'Sign in to {{agent}}…', {
                    agent: getAgentLabel(agent.id)
                  })}
                  onClick={() => signIn(agent.id)}
                >
                  {t('workflow.setup.ai.signIn', 'Sign in…')}
                </Button>
              ) : null}
            </div>
          </div>
        ))}
      </RadioGroup>
      {error ? (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex items-center gap-2">
        <Button type="button" size="sm" variant="outline" disabled={checking} onClick={refresh}>
          {checking ? <LoadingSpinner /> : null}
          {t('workflow.setup.ai.checkAgain', 'Check again')}
        </Button>
        <span className="text-xs text-muted-foreground">
          {t(
            'workflow.setup.ai.signInHint',
            'A signed-out agent unlocks once you finish signing in.'
          )}
        </span>
      </div>
      <WorkspaceDefaultAgentSwitch value={value} onEdit={onEdit} />
    </div>
  )
}
