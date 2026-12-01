import { rmSync } from 'node:fs'
import { getAppEnvironment } from '../../shared/app-lifecycle/app-environment'
import {
  listClaudeProfileHomes,
  listClaudeProfileHomesAsync
} from '../claude-accounts/profiles/claude-profile-homes'
import type { AgentHookSource } from '../../shared/agent-hook-listener/transport/agent-hook-relay'
import type { SFTPWrapper } from 'ssh2'
import type {
  AgentHookInstallState,
  AgentHookInstallStatus
} from '../../shared/agent-hook-listener/configuration/agent-hook-types'
import { readHooksJson } from '../agent-hooks/installation/configuration/hooks-json-read'
import { writeHooksJson } from '../agent-hooks/installation/configuration/hooks-json-write'
import { writeManagedScript } from '../agent-hooks/installation/scripts/managed-hook-script-write'
import { refreshManagedScriptIfPresent } from '../agent-hooks/installation/scripts/managed-hook-script-refresh'
import { getManagedScript } from './hooks/hook-script'
import { refreshClaudeAgentView, removeClaudeAgentView } from './agent-view/agent-view-install'
import { installClaudeHooksRemote } from './hooks/claude-remote-hook-install'
import {
  getWindowsClaudeHookExecutablePath,
  getWindowsClaudeHookFileStatus,
  installWindowsClaudeHookExecutable,
  installWindowsClaudeHookFiles,
  refreshWindowsClaudeHookFiles
} from './hooks/windows-hook-files'

import { getManagedStatusLineScript } from './hooks/statusline-script'
// oxfmt-ignore
import { installClaudeManagedStatusLine, retireClaudeManagedStatusLine } from './hooks/statusline-install'
import { refuseProfileAtDefaultHome } from './hooks/claude-profile-hook-target'
import { publishClaudeHookPlugin, removeClaudeHookPlugin } from './hooks/claude-hook-plugin'
import {
  getClaudePerLaunchHookStatus,
  hooksClaudeDefaultHomePerLaunch
} from './hooks/claude-per-launch-hooks'
import {
  applyManagedHooks,
  CLAUDE_HOOK_SETTINGS,
  getManagedScriptFileName,
  getConfigPath,
  getManagedScriptPath,
  getStatusLineInstallMarkerPath,
  getStatusLineScriptFileName,
  getStatusLineScriptPath,
  findManagedEventHookForms,
  removeManagedHooks,
  removeManagedStatusLine,
  type ClaudeCompatibleHookSettings
} from './hooks/hook-settings'
import { claudeAcceptsExecFormHooks } from './cli-capabilities/claude-hook-event-versions'
import { getManagedEventHook } from './hooks/claude-managed-event-hook'
import {
  getClaudeManagedHookPlan,
  OPENCLAUDE_MANAGED_HOOK_PLAN,
  type ClaudeManagedHookPlan
} from './hooks/claude-managed-hook-events'

type ClaudeHookServiceOptions = {
  agent: AgentHookInstallStatus['agent']
  displayName: string
  settings: ClaudeCompatibleHookSettings
  source?: AgentHookSource
  hookPlan?: ClaudeManagedHookPlan
}

type ClaudeHookInstallOptions = {
  claudeVersion?: string
}

type ClaudeHookTargetOptions = ClaudeHookInstallOptions & {
  configDir?: string
}

const DEFAULT_CLAUDE_HOOK_SERVICE_OPTIONS: ClaudeHookServiceOptions = {
  agent: 'claude',
  displayName: 'Claude',
  settings: CLAUDE_HOOK_SETTINGS
}

export class ClaudeHookService {
  private readonly options: ClaudeHookServiceOptions

  constructor(options: ClaudeHookServiceOptions = DEFAULT_CLAUDE_HOOK_SERVICE_OPTIONS) {
    this.options = options
  }

  private get usesWindowsEntry(): boolean {
    return process.platform === 'win32' && this.options.agent === 'claude'
  }

  private managedScript(target: 'local' | 'posix' = 'local'): string {
    return getManagedScript(target, {
      source: this.options.source,
      skipWhenDevinImportsClaude: this.options.agent === 'claude',
      skipWhenGrokImportsClaude: this.options.agent === 'claude',
      skipWhenCursorImportsClaude: this.options.agent === 'claude',
      decidesPreToolUse: this.options.agent === 'claude'
    })
  }

  // Claude version-gates hook events; compatible CLIs use their own fixed plans.
  private managedHookPlan(options: ClaudeHookInstallOptions): ClaudeManagedHookPlan {
    return this.options.agent === 'claude'
      ? getClaudeManagedHookPlan(options.claudeVersion)
      : (this.options.hookPlan ?? OPENCLAUDE_MANAGED_HOOK_PLAN)
  }

  private unparsableSettings(configPath: string): AgentHookInstallStatus {
    return {
      agent: this.options.agent,
      state: 'error',
      configPath,
      managedHooksPresent: false,
      detail: `Could not parse ${this.options.displayName} settings.json`
    }
  }

  getStatus(options: ClaudeHookTargetOptions = {}): AgentHookInstallStatus {
    const refused = refuseProfileAtDefaultHome(this.options, options.configDir)
    if (refused) {
      return refused
    }
    if (hooksClaudeDefaultHomePerLaunch(this.options.agent, options.configDir)) {
      return getClaudePerLaunchHookStatus(this.options.agent)
    }
    const configPath = getConfigPath(this.options.settings, options.configDir)
    const scriptPath = getManagedScriptPath(this.options.settings)
    const config = readHooksJson(configPath)
    if (!config) {
      return this.unparsableSettings(configPath)
    }

    // Count either Windows launcher form: installation falls back to .cmd when the exe cannot be placed.
    const exePath = this.usesWindowsEntry ? getWindowsClaudeHookExecutablePath(scriptPath) : null
    const events = this.managedHookPlan(options).install.map((event) => event.eventName)
    const { missing, matchedForms } = findManagedEventHookForms(config, events, (eventName) =>
      [null, exePath].map((path) =>
        // An installed exec form proves its CLI accepted it, whatever the probe now reports.
        getManagedEventHook(eventName, scriptPath, this.options.settings, path, { execForm: true })
      )
    )
    const presentCount = matchedForms.length
    const managedHooksPresent = presentCount > 0
    let state: AgentHookInstallState
    let detail: string | null
    if (missing.length === 0) {
      state = 'installed'
      detail = null
    } else if (presentCount === 0) {
      state = 'not_installed'
      detail = null
    } else {
      state = 'partial'
      detail = `Managed hook missing for events: ${missing.join(', ')}`
    }
    const status = { agent: this.options.agent, state, configPath, managedHooksPresent, detail }
    return this.usesWindowsEntry
      ? getWindowsClaudeHookFileStatus(status, scriptPath, matchedForms.includes(1))
      : status
  }

  async refreshManagedScripts(): Promise<void> {
    if (this.options.agent === 'claude') {
      const profiles = await listClaudeProfileHomesAsync(getAppEnvironment().getPath('userData'))
      const homes = hooksClaudeDefaultHomePerLaunch(this.options.agent, undefined)
        ? profiles
        : [undefined, ...profiles]
      for (const configDir of homes) {
        await refreshClaudeAgentView(getConfigPath(this.options.settings, configDir)).catch(
          (error: unknown) => {
            console.warn('[agent-hooks] Claude agent view refresh failed', error)
          }
        )
      }
    }
    const scriptPath = getManagedScriptPath(this.options.settings)
    const payload = this.managedScript()
    await (this.usesWindowsEntry
      ? refreshWindowsClaudeHookFiles(scriptPath, payload)
      : refreshManagedScriptIfPresent(scriptPath, payload))
    // Refresh existing statusline scripts without creating new installs.
    await refreshManagedScriptIfPresent(
      getStatusLineScriptPath(this.options.settings),
      getManagedStatusLineScript('local')
    )
  }

  install(options: ClaudeHookTargetOptions = {}): AgentHookInstallStatus {
    const refused = refuseProfileAtDefaultHome(this.options, options.configDir)
    if (refused) {
      return refused
    }
    const configPath = getConfigPath(this.options.settings, options.configDir)
    const scriptPath = getManagedScriptPath(this.options.settings)
    const perLaunch = hooksClaudeDefaultHomePerLaunch(this.options.agent, options.configDir)
    // Per launch, Orca's entries are built from an empty config: the user's file is never read or edited.
    const config = perLaunch ? {} : readHooksJson(configPath)
    if (!config) {
      return this.unparsableSettings(configPath)
    }

    const plan = this.managedHookPlan(options)
    const exePath = this.usesWindowsEntry ? installWindowsClaudeHookExecutable(scriptPath) : null
    const execForm = claudeAcceptsExecFormHooks(options.claudeVersion)
    let nextConfig = applyManagedHooks(
      config,
      (eventName) =>
        getManagedEventHook(eventName, scriptPath, this.options.settings, exePath, { execForm }),
      getManagedScriptFileName(this.options.settings),
      plan,
      process.platform !== 'win32'
    )
    const payload = this.managedScript()
    if (this.usesWindowsEntry) {
      installWindowsClaudeHookFiles(scriptPath, payload)
    } else {
      writeManagedScript(scriptPath, payload)
    }
    if (options.configDir === undefined) {
      const merged = nextConfig.hooks ?? {}
      // applyManagedHooks appends Orca's entry last per event; reuse it so a user's async choice carries over.
      publishClaudeHookPlugin(this.options.agent, () =>
        Object.fromEntries(
          plan.install.map(({ eventName }) => [eventName, merged[eventName].slice(-1)])
        )
      )
    }
    if (perLaunch) {
      // Claude has one statusLine slot, in the shared settings file; this product never takes it.
      return getClaudePerLaunchHookStatus(this.options.agent)
    }
    // Profiles inherit statusLine from the default-home settings copy.
    if (options.configDir === undefined && plan.statusLine === 'install') {
      nextConfig = installClaudeManagedStatusLine(nextConfig, this.options.settings)
    } else if (options.configDir === undefined && plan.statusLine === 'retire') {
      nextConfig = retireClaudeManagedStatusLine(nextConfig, this.options.settings)
    }
    writeHooksJson(configPath, nextConfig)
    return this.getStatus(options)
  }

  installRemote(
    sftp: SFTPWrapper,
    remoteHome: string,
    options: ClaudeHookInstallOptions = {}
  ): Promise<AgentHookInstallStatus> {
    return installClaudeHooksRemote({
      sftp,
      remoteHome,
      agent: this.options.agent,
      displayName: this.options.displayName,
      settings: this.options.settings,
      plan: this.managedHookPlan(options),
      posixScript: this.managedScript('posix')
    })
  }

  remove(): AgentHookInstallStatus {
    removeClaudeHookPlugin(this.options.agent)
    const configPath = getConfigPath(this.options.settings)
    const config = readHooksJson(configPath)
    if (!config) {
      return this.unparsableSettings(configPath)
    }
    const { config: hooksRemoved, changed: hooksChanged } = removeManagedHooks(
      config,
      getManagedScriptFileName(this.options.settings)
    )
    const { config: nextConfig, changed: statusLineChanged } = removeManagedStatusLine(
      hooksRemoved,
      getStatusLineScriptFileName(this.options.settings)
    )
    if (hooksChanged || statusLineChanged) {
      writeHooksJson(configPath, nextConfig)
    }
    if (this.options.agent === 'claude') {
      for (const configDir of [
        undefined,
        ...listClaudeProfileHomes(getAppEnvironment().getPath('userData'))
      ]) {
        removeClaudeAgentView(getConfigPath(this.options.settings, configDir))
      }
      try {
        // Explicit uninstall resets opt-out memory for a future re-enable.
        rmSync(getStatusLineInstallMarkerPath(this.options.settings), { force: true })
      } catch {
        // Marker cleanup is best-effort.
      }
    }
    return this.getStatus()
  }
}

export const claudeHookService = new ClaudeHookService()
