import { join, posix, win32 } from 'node:path'
import { FORK_PRODUCT_IDENTITY, UPSTREAM_PRODUCT_IDENTITY } from './fork-product-identity'

// Target-platform semantics: a Windows profile is computed and compared as one on any host.
const pathApi = (platform: NodeJS.Platform) => (platform === 'win32' ? win32 : posix)

/** Electron's platform appData base: where every app's userData folder lives. */
export function platformAppDataPath(
  platform: NodeJS.Platform,
  homeDir: string,
  env: NodeJS.ProcessEnv
): string {
  const { join: joinPath } = pathApi(platform)
  if (platform === 'darwin') {
    return joinPath(homeDir, 'Library', 'Application Support')
  }
  if (platform === 'win32') {
    return env.APPDATA || joinPath(homeDir, 'AppData', 'Roaming')
  }
  return env.XDG_CONFIG_HOME || joinPath(homeDir, '.config')
}

/** The packaged fork's default userData, matching Electron's `appData/<productName>`. */
export function forkUserDataPath(
  platform: NodeJS.Platform,
  homeDir: string,
  env: NodeJS.ProcessEnv
): string {
  return pathApi(platform).join(
    platformAppDataPath(platform, homeDir, env),
    FORK_PRODUCT_IDENTITY.userDataDirName
  )
}

export function forkDevUserDataPath(
  platform: NodeJS.Platform,
  homeDir: string,
  env: NodeJS.ProcessEnv
): string {
  return pathApi(platform).join(
    platformAppDataPath(platform, homeDir, env),
    FORK_PRODUCT_IDENTITY.devUserDataDirName
  )
}

/** The fork's own agent hook scripts; upstream's matchers only claim `…/agent-hooks/<script>`. */
export function forkAgentHookScriptDir(homeDir: string): string {
  return join(forkHomeDataPath(homeDir), FORK_PRODUCT_IDENTITY.agentHookDirName)
}

/** Local per-user state the upstream app keeps in `~/.orca`. */
export function forkHomeDataPath(homeDir: string): string {
  return join(homeDir, FORK_PRODUCT_IDENTITY.homeDirName)
}

/** Upstream Orca's packaged, dev or per-worktree dev profile, which a fork process must never adopt. */
export function isUpstreamProfilePath(
  userDataPath: string,
  platform: NodeJS.Platform,
  homeDir: string,
  env: NodeJS.ProcessEnv
): boolean {
  const api = pathApi(platform)
  // macOS and Windows default volumes are case-insensitive.
  const fold = (value: string) => {
    const normalized = api.resolve(value)
    return platform === 'linux' ? normalized : normalized.toLowerCase()
  }
  const appData = platformAppDataPath(platform, homeDir, env)
  const candidate = fold(userDataPath)
  if (
    UPSTREAM_PRODUCT_IDENTITY.userDataDirNames.some(
      (name) => fold(api.join(appData, name)) === candidate
    )
  ) {
    return true
  }
  const worktreeRoot = fold(api.join(appData, UPSTREAM_PRODUCT_IDENTITY.devWorktreeProfilesDirName))
  return candidate === worktreeRoot || candidate.startsWith(worktreeRoot + api.sep)
}
