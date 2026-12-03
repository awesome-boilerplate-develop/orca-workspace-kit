import type React from 'react'
import { useId } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { SettingsRow } from '@/components/settings/form-controls/SettingsFormControls'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { AgentStatus, useDefaultAgentSwitchText } from './AgentStatusText'
import type { WorkspaceSetupAgent } from './use-workspace-setup-agents'

/**
 * Choose AI as settings rows (settings page, 3.11): the same agents, sign-in and rule as the wizard's cards. A
 * signed-out Claude or Codex keeps its Sign in…, and Check again probes the host anew.
 */
export function AgentSelectField({
  value,
  onEdit,
  agents,
  orcaDefault,
  error,
  checking,
  onCheckAgain,
  onSignIn
}: {
  value: WorkspaceSetupDraft['agent']
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  agents: readonly WorkspaceSetupAgent[]
  orcaDefault: string | null
  error: string | undefined
  checking: boolean
  onCheckAgain: () => void
  onSignIn: (agentId: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const selectId = useId()
  const switchId = useId()
  const errorId = useId()
  const chosen = agents.find((agent) => agent.id === value.agentId) ?? null
  const signedOutAgents = agents.filter(
    (agent) => (agent.id === 'claude' || agent.id === 'codex') && agent.signIn !== 'signed-in'
  )
  const switchText = useDefaultAgentSwitchText(value)
  return (
    <>
      <SettingsRow
        label={t('workflow.setup.ai.listLabel', 'Setup AI')}
        htmlFor={selectId}
        description={
          <>
            {chosen ? (
              <AgentStatus agent={chosen} />
            ) : value.agentId ? (
              t('workflow.setup.ai.notOnHost', '{{agent}} is not on this host.', {
                agent: value.agentId
              })
            ) : null}
            {error ? (
              <span id={errorId} className="block text-destructive">
                {error}
              </span>
            ) : null}
          </>
        }
        control={
          <Select
            value={chosen ? chosen.id : undefined}
            onValueChange={(agentId) => onEdit({ kind: 'agent', agent: { ...value, agentId } })}
          >
            <SelectTrigger
              id={selectId}
              size="sm"
              className="w-56"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
            >
              <SelectValue placeholder={t('workflow.setup.ai.choose', 'Choose an AI')} />
            </SelectTrigger>
            <SelectContent>
              {agents.map((agent) => (
                <SelectItem key={agent.id} value={agent.id} disabled={!agent.usable}>
                  <AgentIcon agent={agent.id} size={14} />
                  {getAgentLabel(agent.id)}
                  {agent.id === orcaDefault
                    ? ` · ${t('workflow.setup.ai.orcaDefault', 'Aurox default')}`
                    : agent.signIn === 'signed-out'
                      ? ` · ${t('workflow.setup.ai.signedOut', 'Signed out')}`
                      : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />
      <SettingsRow
        label={t('workflow.setup.ai.hostAgents', 'Coding agents on this host')}
        description={t(
          'workflow.setup.ai.signInHint',
          'A signed-out agent unlocks once you finish signing in.'
        )}
        control={
          <span className="flex flex-wrap justify-end gap-2">
            {signedOutAgents.map((agent) => (
              <Button
                key={agent.id}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onSignIn(agent.id)}
              >
                {t('workflow.setup.ai.signInNamed', 'Sign in to {{agent}}…', {
                  agent: getAgentLabel(agent.id)
                })}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={checking}
              onClick={onCheckAgain}
            >
              {checking ? <LoadingSpinner /> : null}
              {t('workflow.setup.ai.checkAgain', 'Check again')}
            </Button>
          </span>
        }
      />
      {switchText ? (
        <SettingsRow
          label={switchText.label}
          htmlFor={switchId}
          description={switchText.description}
          control={
            <Switch
              id={switchId}
              checked={value.useAsWorkspaceDefault}
              onCheckedChange={(checked) =>
                onEdit({ kind: 'agent', agent: { ...value, useAsWorkspaceDefault: checked } })
              }
            />
          }
        />
      ) : null}
    </>
  )
}
