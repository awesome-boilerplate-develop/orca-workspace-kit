import type { WorkspaceSetupDraft } from './workspace-setup-draft'

/** The agent fields that make the file's `defaultAgent` exactly `defaultAgent`, whatever the setup AI is. */
export function withDefaultAgent(
  agent: WorkspaceSetupDraft['agent'],
  defaultAgent: string
): WorkspaceSetupDraft['agent'] {
  const { otherDefaultAgent: _other, ...rest } = agent
  if (defaultAgent === 'inherit') {
    return { ...rest, useAsWorkspaceDefault: false }
  }
  return defaultAgent === agent.agentId
    ? { ...rest, useAsWorkspaceDefault: true }
    : { ...rest, useAsWorkspaceDefault: false, otherDefaultAgent: defaultAgent }
}
