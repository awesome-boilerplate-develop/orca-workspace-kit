// Keep erasable-only, dependency-free TypeScript: build config requires it via Node type stripping and the renderer imports it.

/** The fork's app identity. Build config and runtime both read it, so a rename is one edit here. */
export const FORK_PRODUCT_IDENTITY = {
  productName: 'Aurox',
  /** The titlebar label beside the sidebar toggle; separate so a longer productName can shorten there. */
  shortName: 'Aurox',
  appId: 'dev.aurox.ade',
  devAppName: 'Aurox Dev',
  /** Packaged userData folder under the platform appData directory. */
  userDataDirName: 'Aurox',
  /** Dev profiles: distinct from upstream's `orca-dev`, yet keep the `orca-dev` prefix dev-mode checks match; short for macOS socket paths. */
  devUserDataDirName: 'orca-dev-aurox',
  devWorktreeProfilesDirName: 'orca-dev-aurox-wt',
  urlScheme: 'aurox',
  /** The command a PATH install creates, so the user's real `orca` is never replaced. */
  pathCommandName: 'aurox',
  devPathCommandName: 'aurox-dev',
  /** Per-user home folder for local credentials and settings that upstream keeps in `~/.orca`. */
  homeDirName: '.aurox',
  /** Agent hook scripts under the fork home. Never `agent-hooks`: upstream claims any `…/agent-hooks/<script>` entry. */
  agentHookDirName: 'aurox-hooks',
  /** Managed-server install root on SSH/WSL hosts; upstream deploys to `~/.orca-remote`. */
  remoteInstallDirName: '.aurox-remote',
  /** Shared-home per-machine data roots on SSH hosts: `~/<prefix><machine key>`. */
  remoteMachineDataPrefix: '.aurox-',
  linuxPackageName: 'aurox',
  artifactPrefix: 'aurox',
  autoUpdateEnabled: false,
  /** Ships and installs only here for now; Windows/Linux packaging and CLI registration refuse. */
  supportedPlatforms: ['darwin'],
  /** The bare `orca` / `orca-dev` commands stay upstream's. */
  claimsBareOrcaCommand: false,
  /** Shared agent skill folders (~/.agents/skills, …) stay upstream Orca's to install and update. */
  writesSharedAgentSkills: false,
  /** Upstream Orca's legacy agent-hook artifacts are its own to migrate; this product never wrote them. */
  cleansUpstreamLegacyHooks: false,
  /** Cloud sign-in fallbacks return through upstream's `orca://`, so this product refuses them. */
  acceptsUpstreamSchemeCallbacks: false,
  /** User-global agent config (~/.claude, ~/.codex, …) is shared with upstream Orca: hooks are injected per launch instead. */
  writesSharedAgentConfig: false,
  /** Claude's custom `orca` theme file and theme selection are upstream Orca's. */
  syncsClaudeTheme: false,
  /** `serve` login services and their launchd/systemd units are upstream Orca's. */
  installsServeService: false,
  /**
   * A new profile starts with no workspace (State A), not upstream's home folder project with its terminal; finishing
   * onboarding then leaves State A's Add workspace to the user instead of opening upstream's Add Project dialog.
   */
  seedsHomeWorkspace: false,
  /** Upstream Orca's GitHub star prompts (card, onboarding toast, Settings support row) are not this product's to ask. */
  promptsUpstreamGitHubStar: false
} as const

/**
 * Names an earlier build of this product ("Orca Workspace Kit") wrote. Recognized only so hook entries it installed
 * count as this product's own: cleanup and uninstall remove them, and they never post beside the current hooks.
 */
export const FORK_LEGACY_IDENTITY = {
  homeDirName: '.orca-workspace-kit',
  agentHookDirName: 'orca-wk-hooks'
} as const

/** Upstream Orca's identity: the fork must never take these local names, only recognize them. */
export const UPSTREAM_PRODUCT_IDENTITY = {
  appId: 'com.stablyai.orca',
  userDataDirNames: ['orca', 'Orca', 'orca-dev'],
  devWorktreeProfilesDirName: 'orca-dev-wt',
  urlScheme: 'orca',
  /** Hook endpoint variables upstream panes export; this product uses `ORCA_WK_AGENT_HOOK_*` so neither app's hooks post to the other. */
  agentHookEnvNames: [
    'ORCA_AGENT_HOOK_ENDPOINT',
    'ORCA_AGENT_HOOK_PORT',
    'ORCA_AGENT_HOOK_TOKEN',
    'ORCA_AGENT_HOOK_ROOT'
  ]
} as const

export const UNSUPPORTED_PLATFORM_MESSAGE = `Not supported for ${FORK_PRODUCT_IDENTITY.productName} yet.`

export function isForkSupportedPlatform(platform: string): boolean {
  return FORK_PRODUCT_IDENTITY.supportedPlatforms.some((supported) => supported === platform)
}

/** Set by this product's desktop in every child it starts; upstream Orca never sets it. */
export const PRODUCT_ID_ENV = 'ORCA_PRODUCT_ID'

/** A positive claim that this process environment was started by this product. */
export function hasForkProductIdentity(env: Readonly<Record<string, string | undefined>>): boolean {
  return env[PRODUCT_ID_ENV] === FORK_PRODUCT_IDENTITY.appId
}

/** Runtime metadata this product wrote; upstream's carries no productId. */
export function isForkRuntimeMetadata(metadata: unknown): boolean {
  return (
    typeof metadata === 'object' &&
    metadata !== null &&
    'productId' in metadata &&
    metadata.productId === FORK_PRODUCT_IDENTITY.appId
  )
}

/** Shared agent skill folders are upstream's: an older product could rewrite a newer upstream copy. */
export function refuseSharedAgentSkillWrites(): void {
  if (!FORK_PRODUCT_IDENTITY.writesSharedAgentSkills) {
    throw new Error(
      `${FORK_PRODUCT_IDENTITY.productName} does not install or update Orca's bundled agent skills; upstream Orca manages them.`
    )
  }
}

/** Copy that names upstream's product (in any locale) names this one instead. */
export function withForkProductName(text: string): string {
  return text.replace(/\bOrca\b/g, FORK_PRODUCT_IDENTITY.productName)
}

export function forkBundleId(suffix?: string): string {
  return suffix ? `${FORK_PRODUCT_IDENTITY.appId}.${suffix}` : FORK_PRODUCT_IDENTITY.appId
}

/** Fork links arrive as `aurox://…`; Orca's routers parse the upstream `orca:` form. */
export function toUpstreamOrcaLink(url: string): string {
  const prefix = `${FORK_PRODUCT_IDENTITY.urlScheme}:`
  return url.toLowerCase().startsWith(prefix)
    ? `${UPSTREAM_PRODUCT_IDENTITY.urlScheme}:${url.slice(prefix.length)}`
    : url
}
