import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import {
  FORK_PRODUCT_IDENTITY,
  hasForkProductIdentity,
  isForkRuntimeMetadata,
  PRODUCT_ID_ENV,
  UPSTREAM_PRODUCT_IDENTITY
} from '../../../shared/app-lifecycle/identity/fork-product-identity'
import {
  forkHomeDataPath,
  isUpstreamProfilePath
} from '../../../shared/app-lifecycle/identity/fork-profile-paths'
import { enforceSharedAgentConfigPolicy } from '../../agent-hooks/installation/configuration/shared-agent-config-guard'
import { getRuntimeMetadataPath } from '../../../shared/remote-runtime/bootstrap/runtime-bootstrap'

const INHERITED_LAUNCH_OVERRIDE_ENV_NAMES = [
  'ORCA_OPEN_COMMAND',
  'ORCA_APP_EXECUTABLE',
  'ORCA_APP_EXECUTABLE_NEEDS_APP_ROOT',
  'ORCA_CLI_COMMAND',
  'ORCA_CLI_HANDOFF'
]

// One-shot startup read: a profile is refused before anything opens it.
/** Refuse another Orca product's profile: its known folders, or a profile whose live runtime it owns. */
export function describeForeignProfile(userDataPath: string, appDataPath: string): string | null {
  if (isUpstreamProfilePath(userDataPath, process.platform, homedir(), process.env)) {
    return `Refusing to open upstream Orca's profile at ${userDataPath}.`
  }
  const ownDefaults = [
    join(appDataPath, FORK_PRODUCT_IDENTITY.userDataDirName),
    join(appDataPath, FORK_PRODUCT_IDENTITY.devUserDataDirName)
  ]
  if (ownDefaults.some((path) => resolve(path) === resolve(userDataPath))) {
    return null
  }
  const metadataPath = getRuntimeMetadataPath(userDataPath)
  if (!existsSync(metadataPath)) {
    return null
  }
  try {
    const metadata: unknown = JSON.parse(readFileSync(metadataPath, 'utf8'))
    return isForkRuntimeMetadata(metadata)
      ? null
      : `Refusing to open ${userDataPath}: another Orca app's runtime owns it.`
  } catch {
    return null
  }
}

/** This product's userData for a non-E2E launch; null keeps an explicit `--user-data-dir`. */
export function productUserDataPath(
  isDev: boolean,
  appDataPath: string,
  hasUserDataSwitch: boolean
): string | null {
  if (!isDev) {
    // Pin this product's profile: a packaged build missing productName would otherwise share upstream's folder.
    return hasUserDataSwitch ? null : join(appDataPath, FORK_PRODUCT_IDENTITY.userDataDirName)
  }
  const override = process.env.ORCA_DEV_USER_DATA_PATH
  if (override && !isUpstreamProfilePath(override, process.platform, homedir(), process.env)) {
    // Why: run-electron-vite-dev.mjs resolves a per-worktree (or shared dev) profile here; repros also pass isolated ones.
    return override
  }
  if (override) {
    // Inherited from an upstream Orca terminal: that profile belongs to the other app.
    console.warn(`[profile] Ignoring upstream Orca profile override ${override}`)
  }
  // Why: launches that bypass the dev runner still need a dev-only path, or they overwrite the packaged app's runtime pointer under userData and break the CLI.
  return join(appDataPath, FORK_PRODUCT_IDENTITY.devUserDataDirName)
}

/** Children (terminals, agents, CLI) carry this product's marker and never upstream's hook endpoint. */
export function claimProcessEnvForThisProduct(env: NodeJS.ProcessEnv): void {
  if (!hasForkProductIdentity(env)) {
    // Launch overrides inherited from another Orca app's terminal would make our CLI start that app.
    for (const name of INHERITED_LAUNCH_OVERRIDE_ENV_NAMES) {
      delete env[name]
    }
  }
  env[PRODUCT_ID_ENV] = FORK_PRODUCT_IDENTITY.appId
  for (const name of UPSTREAM_PRODUCT_IDENTITY.agentHookEnvNames) {
    delete env[name]
  }
}

/** Startup: children carry this product's marker, and agent-config writers keep off upstream's files. */
export function claimProcessForThisProduct(env: NodeJS.ProcessEnv, userDataPath: string): void {
  claimProcessEnvForThisProduct(env)
  enforceSharedAgentConfigPolicy({
    homeDir: homedir(),
    ownedRoots: [userDataPath, forkHomeDataPath(homedir())]
  })
}
