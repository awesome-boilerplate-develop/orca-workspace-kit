import type { SFTPWrapper } from 'ssh2'
import type { AgentHookInstallStatus } from '../../../shared/agent-hook-listener/configuration/agent-hook-types'
import {
  readHooksJsonRemote,
  writeHooksJsonRemote
} from '../../agent-hooks/installation/configuration/hooks-json-remote'
import { writeManagedScriptRemote } from '../../agent-hooks/installation/scripts/managed-script-write-remote'
import { removeClaudeAgentViewRemote } from '../agent-view/agent-view-install'
import { getPosixManagedEventHook } from './claude-managed-event-hook'
import type { ClaudeManagedHookPlan } from './claude-managed-hook-events'
import {
  applyManagedHooks,
  getPosixManagedScriptFileName,
  getRemoteConfigPath,
  type ClaudeCompatibleHookSettings
} from './hook-settings'

export async function installClaudeHooksRemote({
  sftp,
  remoteHome,
  agent,
  displayName,
  settings,
  plan,
  posixScript
}: {
  sftp: SFTPWrapper
  remoteHome: string
  agent: AgentHookInstallStatus['agent']
  displayName: string
  settings: ClaudeCompatibleHookSettings
  plan: ClaudeManagedHookPlan
  posixScript: string
}): Promise<AgentHookInstallStatus> {
  // Remote hook installation targets POSIX hosts regardless of the client platform.
  const remoteConfigPath = getRemoteConfigPath(remoteHome, settings)
  const remoteScriptFileName = getPosixManagedScriptFileName(settings)
  const remoteScriptPath = `${remoteHome.replace(/\/$/, '')}/.orca-workspace-kit/orca-wk-hooks/${remoteScriptFileName}`
  try {
    const config = await readHooksJsonRemote(sftp, remoteConfigPath)
    if (!config) {
      return {
        agent,
        state: 'error',
        configPath: remoteConfigPath,
        managedHooksPresent: false,
        detail: `Could not parse remote ${displayName} settings.json`
      }
    }

    // Settings resolve HOME at runtime; SFTP writes to the discovered remote home.
    const nextConfig = applyManagedHooks(
      config,
      (eventName) => getPosixManagedEventHook(eventName, remoteScriptPath),
      remoteScriptFileName,
      plan,
      true
    )

    // Publish scripts before settings can reference them.
    await writeManagedScriptRemote(sftp, remoteScriptPath, posixScript)
    // Remote relays lack the statusline route, and remote account usage cannot be attributed locally.
    await writeHooksJsonRemote(sftp, remoteConfigPath, nextConfig)
    if (agent === 'claude') {
      await removeClaudeAgentViewRemote(sftp, remoteConfigPath).catch((error: unknown) => {
        console.warn('[agent-hooks] Remote Claude agent view migration failed', error)
      })
    }

    return {
      agent,
      state: 'installed',
      configPath: remoteConfigPath,
      managedHooksPresent: true,
      detail: null
    }
  } catch (err) {
    return {
      agent,
      state: 'error',
      configPath: remoteConfigPath,
      managedHooksPresent: false,
      detail: err instanceof Error ? err.message : String(err)
    }
  }
}
