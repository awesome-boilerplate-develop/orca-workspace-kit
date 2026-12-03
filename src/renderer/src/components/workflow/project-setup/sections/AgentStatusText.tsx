import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupAgent } from './use-workspace-setup-agents'
import { SIGN_IN_AWARE_AGENTS } from './workspace-setup-agent-sign-in'

/** What Orca knows about an agent's sign-in on the workspace's host (3.1). */
export function AgentStatus({ agent }: { agent: WorkspaceSetupAgent }): React.JSX.Element {
  const t = useTranslate()
  if (agent.chat === 'terminal') {
    return (
      <span className="text-xs text-muted-foreground">
        {t(
          'workflow.setup.ai.terminalOnly',
          'terminal only — messages are pasted by hand · untested'
        )}
      </span>
    )
  }
  if (!SIGN_IN_AWARE_AGENTS.has(agent.id)) {
    return (
      <span className="text-xs text-muted-foreground">
        {t('workflow.setup.ai.detectedUntested', 'detected · untested')}
      </span>
    )
  }
  switch (agent.signIn) {
    case 'signed-in':
      return (
        <span className="text-xs text-muted-foreground">
          {t('workflow.setup.ai.signedIn', 'signed in')}
        </span>
      )
    case 'signed-out':
      return <Badge variant="warning">{t('workflow.setup.ai.signedOut', 'Signed out')}</Badge>
    case 'unknown':
      return (
        <span className="text-xs text-muted-foreground">
          {t('workflow.setup.ai.signInUnknown', 'detected · couldn’t check sign-in')}
        </span>
      )
  }
}

/** The default-agent switch's label and its on/off explanation (wizard switch and settings row). */
export function useDefaultAgentSwitchText(
  value: WorkspaceSetupDraft['agent']
): { label: string; description: string } | null {
  const t = useTranslate()
  const name = (id: string): string => (isTuiAgent(id) ? getAgentLabel(id) : id)
  if (!value.agentId) {
    return null
  }
  return {
    label: t(
      'workflow.setup.ai.useAsDefault',
      'Also use {{agent}} as this workspace’s default agent',
      {
        agent: name(value.agentId)
      }
    ),
    description: value.useAsWorkspaceDefault
      ? t('workflow.setup.ai.defaultOn', 'New agents opened from this workspace start with it.')
      : value.otherDefaultAgent
        ? t(
            'workflow.setup.ai.defaultOther',
            'Off: this workspace keeps {{agent}} as its default agent.',
            {
              agent: name(value.otherDefaultAgent)
            }
          )
        : t(
            'workflow.setup.ai.defaultOff',
            'Off: this workspace keeps Aurox’s default agent (defaultAgent: inherit).'
          )
  }
}
