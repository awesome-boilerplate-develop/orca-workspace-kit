import { join } from 'node:path'
import { getAppEnvironment } from '../../../shared/app-lifecycle/app-environment'
import { FORK_PRODUCT_IDENTITY } from '../../../shared/app-lifecycle/identity/fork-product-identity'
import type { AgentHookInstallStatus } from '../../../shared/agent-hook-listener/configuration/agent-hook-types'
import { getClaudeHookPluginDir, isClaudeHookPluginPublished } from './claude-hook-plugin'

/** The user's own config folder is shared with upstream Orca: this product hooks it per launch. */
export function hooksClaudeDefaultHomePerLaunch(
  agent: AgentHookInstallStatus['agent'],
  configDir: string | undefined
): boolean {
  return (
    configDir === undefined && agent === 'claude' && !FORK_PRODUCT_IDENTITY.writesSharedAgentConfig
  )
}

/** Installed means each fork pane passes Claude the plugin that holds the hooks. */
export function getClaudePerLaunchHookStatus(
  agent: AgentHookInstallStatus['agent']
): AgentHookInstallStatus {
  const present = isClaudeHookPluginPublished()
  return {
    agent,
    state: present ? 'installed' : 'not_installed',
    configPath: join(
      getClaudeHookPluginDir(getAppEnvironment().getPath('userData')),
      'hooks',
      'hooks.json'
    ),
    managedHooksPresent: present,
    detail: null
  }
}
