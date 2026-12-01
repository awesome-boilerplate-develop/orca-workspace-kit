import type React from 'react'
import { useState } from 'react'
import { Check, Copy, Loader2, RefreshCw, SquareTerminal } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useClipboardTextCopyFeedback } from '@/hooks/clipboard/use-clipboard-text-copy-feedback'
import { openAgentSettingsAction } from '@/components/settings/navigation/open-agent-settings'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'

type InstallShell = 'unix' | 'windows'

/** Install commands per host shell (3.1). Codex installs through npm everywhere. */
const INSTALL_COMMANDS: Record<InstallShell, { agent: string; command: string }[]> = {
  unix: [
    { agent: 'Claude Code', command: 'curl -fsSL https://claude.ai/install.sh | bash' },
    { agent: 'Codex', command: 'npm install -g @openai/codex' }
  ],
  windows: [
    { agent: 'Claude Code', command: 'irm https://claude.ai/install.ps1 | iex' },
    { agent: 'Codex', command: 'npm install -g @openai/codex' }
  ]
}

function CopyCommand({ agent, command }: { agent: string; command: string }): React.JSX.Element {
  const t = useTranslate()
  const { copyText, status } = useClipboardTextCopyFeedback(command)
  return (
    <li className="flex flex-col gap-1">
      <span className="text-sm font-medium">{agent}</span>
      <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 py-1 pr-1 pl-3">
        <code className="min-w-0 flex-1 truncate font-mono text-xs select-text">{command}</code>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          aria-label={t('workflow.setup.ai.copyCommand', 'Copy the {{agent}} install command', {
            agent
          })}
          onClick={() => void copyText()}
        >
          {status === 'copied' ? <Check aria-hidden /> : <Copy aria-hidden />}
          <span className="w-12 text-left">
            {status === 'copied'
              ? t('workflow.setup.ai.copied', 'Copied')
              : t('workflow.setup.ai.copy', 'Copy')}
          </span>
        </Button>
      </div>
    </li>
  )
}

/**
 * 3.1 with no usable agent: install commands for the OS agents run on in this workspace (the SSH host's, the paired
 * server's, Linux for a WSL project), a terminal there to run them, Orca's agent settings on that host to enable one
 * already installed, and Check again. While the host's OS is unknown the member picks the shell.
 */
export function AgentInstallGuide({
  remoteHost,
  hostPlatform,
  settingsHost,
  checking,
  onCheckAgain,
  onOpenTerminal
}: {
  /** The workspace lives on an SSH host or a paired server, not this computer. */
  remoteHost: boolean
  hostPlatform: NodeJS.Platform | null
  /** Whose agent settings apply: this app or a paired server; null on SSH, where the link is left out. */
  settingsHost: RuntimeClientTarget | null
  checking: boolean
  onCheckAgain: () => void
  onOpenTerminal: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [chosen, setChosen] = useState<InstallShell>('unix')
  const shell: InstallShell =
    hostPlatform === null ? chosen : hostPlatform === 'win32' ? 'windows' : 'unix'
  const settings = openAgentSettingsAction(
    settingsHost?.kind === 'environment' ? settingsHost : undefined,
    t
  )
  return (
    <div className="flex flex-col gap-4" data-setup-agent-install-guide>
      <p className="text-sm text-muted-foreground">
        {remoteHost
          ? t(
              'workflow.setup.ai.noneRemote',
              'Orca found no coding agent on this workspace’s host. Install one there, sign in, then Check again.'
            )
          : t(
              'workflow.setup.ai.none',
              'Orca found no coding agent on this computer. Install one, sign in, then Check again.'
            )}
      </p>
      {hostPlatform === null ? (
        <ToggleGroup
          type="single"
          variant="segmented"
          size="sm"
          spacing={1}
          className="self-start"
          aria-label={t('workflow.setup.ai.hostShell', 'Host shell')}
          value={shell}
          onValueChange={(value) => {
            if (value === 'unix' || value === 'windows') {
              setChosen(value)
            }
          }}
        >
          <ToggleGroupItem value="unix">
            {t('workflow.setup.ai.shellUnix', 'macOS / Linux')}
          </ToggleGroupItem>
          <ToggleGroupItem value="windows">
            {t('workflow.setup.ai.shellWindows', 'Windows')}
          </ToggleGroupItem>
        </ToggleGroup>
      ) : null}
      <ul className="flex flex-col gap-3">
        {INSTALL_COMMANDS[shell].map((entry) => (
          <CopyCommand key={entry.agent} agent={entry.agent} command={entry.command} />
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="outline" onClick={onOpenTerminal}>
          <SquareTerminal aria-hidden />
          {t('workflow.setup.openTerminalAtRoot', 'Open terminal at root')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={checking}
          onClick={onCheckAgain}
        >
          {checking ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
          {t('workflow.setup.ai.checkAgain', 'Check again')}
        </Button>
        {settingsHost ? (
          <Button type="button" size="sm" variant="link" onClick={settings.onClick}>
            {t('workflow.setup.ai.agentSettings', 'Orca Agent Settings')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
