import type React from 'react'
import { useState } from 'react'
import { Check, ChevronRight, Copy, ExternalLink } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { ManagedRuntimeInstallRow } from '@/components/managed-runtime/ManagedRuntimeInstallRow'
import { managedRuntimeInstallView } from '@/components/managed-runtime/managed-runtime-install-view'
import { openAgentSettingsAction } from '@/components/settings/navigation/open-agent-settings'
import { useClipboardTextCopyFeedback } from '@/hooks/clipboard/use-clipboard-text-copy-feedback'
import { openAppHttpLinkFromAnchor } from '@/lib/browser/navigation/app-http-link-open'
import type { AgentCatalogEntry } from '@/lib/agent-catalog/agent-catalog'
import { useManagedRuntimeInstall } from '@/runtime/hosts/installation/use-managed-runtime-install'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'

type InstallShell = 'unix' | 'windows'

/** The install commands Orca knows, per host shell; other agents link to their install page. Codex installs through npm everywhere. */
const INSTALL_COMMANDS: Partial<Record<string, Record<InstallShell, string>>> = {
  claude: {
    unix: 'curl -fsSL https://claude.ai/install.sh | bash',
    windows: 'irm https://claude.ai/install.ps1 | iex'
  },
  codex: {
    unix: 'npm install -g @openai/codex',
    windows: 'npm install -g @openai/codex'
  }
}

function InstallCommand({ command, label }: { command: string; label: string }): React.JSX.Element {
  const t = useTranslate()
  const { copyText, status } = useClipboardTextCopyFeedback(command)
  return (
    <div className="flex min-w-0 items-center gap-1">
      <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground select-text">
        {command}
      </code>
      <Button
        type="button"
        size="xs"
        variant="ghost"
        aria-label={t('workflow.setup.ai.copyCommand', 'Copy the {{agent}} install command', {
          agent: label
        })}
        onClick={() => void copyText()}
      >
        {status === 'copied' ? <Check aria-hidden /> : <Copy aria-hidden />}
      </Button>
    </div>
  )
}

function InstallPageLink({
  entry,
  primary
}: {
  entry: AgentCatalogEntry
  primary: boolean
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <Button asChild size="xs" variant={primary ? 'default' : 'outline'}>
      <a
        href={entry.homepageUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={openAppHttpLinkFromAnchor}
      >
        {t('workflow.setup.ai.installPage', 'Install')}
        <ExternalLink aria-hidden />
      </a>
    </Button>
  )
}

function InstallRowLayout({
  entry,
  detail,
  actions
}: {
  entry: AgentCatalogEntry
  detail: React.ReactNode
  actions: React.ReactNode
}): React.JSX.Element {
  return (
    <li className="flex items-center gap-3 py-2" data-setup-install-agent={entry.id}>
      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-muted text-foreground">
        <AgentIcon agent={entry.id} size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{entry.label}</span>
        {detail}
      </span>
      <span className="flex shrink-0 items-center gap-1.5">{actions}</span>
    </li>
  )
}

/** Orca's own installer where the host offers one for this agent; else the command and the agent's install page. */
function InstallRowWithInstaller({
  entry,
  host,
  shell,
  primary
}: {
  entry: AgentCatalogEntry
  host: RuntimeClientTarget
  shell: InstallShell
  primary: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const runtime = useManagedRuntimeInstall(host, entry.id, true)
  // A host copy Orca doesn't install (its status has nothing to run) falls back to the command and install page.
  const view =
    runtime.kind === 'active'
      ? managedRuntimeInstallView(runtime.snapshot, entry.label, false, t)
      : null
  if (runtime.kind !== 'active' || !view || (!view.action && !view.error && !view.busy)) {
    return <InstallRowWithCommand entry={entry} shell={shell} primary={primary} />
  }
  return (
    <ManagedRuntimeInstallRow observation={runtime} agentLabel={entry.label} menu={false}>
      {(line, actions) => <InstallRowLayout entry={entry} detail={line} actions={actions} />}
    </ManagedRuntimeInstallRow>
  )
}

function InstallRowWithCommand({
  entry,
  shell,
  primary
}: {
  entry: AgentCatalogEntry
  shell: InstallShell
  primary: boolean
}): React.JSX.Element {
  const command = INSTALL_COMMANDS[entry.id]?.[shell]
  return (
    <InstallRowLayout
      entry={entry}
      detail={command ? <InstallCommand command={command} label={entry.label} /> : null}
      actions={<InstallPageLink entry={entry} primary={primary} />}
    />
  )
}

/**
 * 3.1 "Not installed — install one": the enabled agents the workspace's host lacks, shut while a usable one is
 * found and open and primary when none is. Installing leaves Orca's agent settings as they are.
 */
export function AgentInstallList({
  entries,
  noneUsable,
  remoteHost,
  hostPlatform,
  settingsHost
}: {
  entries: readonly AgentCatalogEntry[]
  noneUsable: boolean
  /** The workspace lives on an SSH host or a paired server, not this computer. */
  remoteHost: boolean
  hostPlatform: NodeJS.Platform | null
  /** Whose agents Orca can install for: this app or a paired server; null on SSH, where only the install page opens. */
  settingsHost: RuntimeClientTarget | null
}): React.JSX.Element | null {
  const t = useTranslate()
  const [chosen, setChosen] = useState<boolean | null>(null)
  const open = noneUsable || chosen === true
  const shell: InstallShell = hostPlatform === 'win32' ? 'windows' : 'unix'
  const settings = openAgentSettingsAction(
    settingsHost?.kind === 'environment' ? settingsHost : undefined,
    t
  )
  if (entries.length === 0) {
    return null
  }
  return (
    <Collapsible open={open} onOpenChange={setChosen} data-setup-agent-install-list>
      <CollapsibleTrigger variant="summary">
        <span className="flex items-center gap-1.5 font-medium">
          {t('workflow.setup.ai.notInstalled', 'Not installed — install one')}
          <span className="tabular-nums text-muted-foreground/70">{entries.length}</span>
        </span>
        <ChevronRight
          aria-hidden
          className={open ? 'size-4 rotate-90 transition-transform' : 'size-4 transition-transform'}
        />
      </CollapsibleTrigger>
      <CollapsibleContent animation="height">
        <div className="flex flex-col gap-2 pt-3">
          {noneUsable ? (
            <p className="text-sm text-muted-foreground">
              {remoteHost
                ? t(
                    'workflow.setup.ai.noneRemote',
                    'Aurox found no usable coding agent on this workspace’s host. Install one there, sign in, then refresh.'
                  )
                : t(
                    'workflow.setup.ai.none',
                    'Aurox found no usable coding agent on this computer. Install one, sign in, then refresh.'
                  )}
            </p>
          ) : null}
          <ul className="divide-y divide-border">
            {entries.map((entry) =>
              settingsHost ? (
                <InstallRowWithInstaller
                  key={entry.id}
                  entry={entry}
                  host={settingsHost}
                  shell={shell}
                  primary={noneUsable}
                />
              ) : (
                <InstallRowWithCommand
                  key={entry.id}
                  entry={entry}
                  shell={shell}
                  primary={noneUsable}
                />
              )
            )}
          </ul>
          <p className="text-xs text-muted-foreground">
            {t(
              'workflow.setup.ai.installHint',
              'Installing only adds the agent. Aurox’s agent settings stay as they are; refresh to see it here.'
            )}
            {settingsHost ? (
              <Button type="button" size="xs" variant="link" onClick={settings.onClick}>
                {t('workflow.setup.ai.agentSettings', 'Aurox Agent Settings')}
              </Button>
            ) : null}
          </p>
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
