import type React from 'react'
import { useId } from 'react'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupItemSlot } from '@/components/ui/radio-group'
import { AgentPickerButton } from '@/components/onboarding/AgentPickerButton'
import { getAgentCatalog, getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import type { WorkspaceSetupAgent } from './use-workspace-setup-agents'
import { SIGN_IN_AWARE_AGENTS } from './workspace-setup-agent-sign-in'

/** The setup chat opens as a native chat wherever the agent has one on the host; otherwise its terminal runs (3.12). */
function agentCardDetail(agent: WorkspaceSetupAgent, t: Translate): string {
  if (agent.chat === 'terminal') {
    return t('workflow.setup.ai.cardTerminalOnly', 'Terminal only — pasted by hand · untested')
  }
  if (!SIGN_IN_AWARE_AGENTS.has(agent.id)) {
    return agent.chat === 'chat'
      ? t('workflow.setup.ai.cardChatUntested', 'Chat · untested')
      : t('workflow.setup.ai.cardChatUnknown', 'Chat support not checked · untested')
  }
  switch (agent.signIn) {
    case 'signed-in':
      return t('workflow.setup.ai.cardSignedIn', 'Signed in · Chat')
    case 'signed-out':
      return t('workflow.setup.ai.cardSignedOut', 'Not signed in · Chat')
    case 'unknown':
      return t('workflow.setup.ai.cardSignInUnknown', 'Sign-in not checked · Chat')
  }
}

/** 3.1 detected agents as onboarding-style cards in one radio group; a known signed-out one cannot be chosen. */
export function AgentChoiceCards({
  value,
  onEdit,
  agents,
  error,
  onSignIn
}: {
  value: WorkspaceSetupDraft['agent']
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  agents: readonly WorkspaceSetupAgent[]
  error: string | undefined
  onSignIn: (agentId: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const errorId = useId()
  const catalog = getAgentCatalog()
  return (
    <>
      <RadioGroup
        layout="default"
        className="grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]"
        aria-label={t('workflow.setup.ai.listLabel', 'Setup AI')}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        value={value.agentId ?? ''}
        onValueChange={(agentId) => onEdit({ kind: 'agent', agent: { ...value, agentId } })}
      >
        {agents.map((agent) => {
          const entry = catalog.find((candidate) => candidate.id === agent.id)
          if (!entry) {
            return null
          }
          const signInSlot = SIGN_IN_AWARE_AGENTS.has(agent.id) && agent.signIn !== 'signed-in'
          return (
            <div key={agent.id} className="relative flex min-w-0 items-stretch">
              <RadioGroupItemSlot value={agent.id} disabled={!agent.usable}>
                <AgentPickerButton
                  agent={entry}
                  selected={value.agentId === agent.id}
                  className={signInSlot ? 'flex-1 pr-24' : 'flex-1'}
                  detail={agentCardDetail(agent, t)}
                  data-setup-agent={agent.id}
                  data-sign-in={agent.signIn}
                  // Enter picks this agent (Radix radios ignore it); it never presses the wizard's Continue.
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && agent.usable) {
                      event.preventDefault()
                      onEdit({ kind: 'agent', agent: { ...value, agentId: agent.id } })
                    }
                  }}
                />
              </RadioGroupItemSlot>
              {signInSlot ? (
                <Button
                  type="button"
                  size="sm"
                  className="absolute top-1/2 right-2 -translate-y-1/2"
                  variant={agent.signIn === 'signed-out' ? 'outline' : 'ghost'}
                  aria-label={t('workflow.setup.ai.signInNamed', 'Sign in to {{agent}}…', {
                    agent: getAgentLabel(agent.id)
                  })}
                  onClick={() => onSignIn(agent.id)}
                >
                  {t('workflow.setup.ai.signIn', 'Sign in…')}
                </Button>
              ) : null}
            </div>
          )
        })}
      </RadioGroup>
      {error ? (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </>
  )
}
