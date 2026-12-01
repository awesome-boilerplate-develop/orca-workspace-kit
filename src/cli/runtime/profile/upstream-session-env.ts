import { readFileSync } from 'node:fs'
import {
  hasForkProductIdentity,
  isForkRuntimeMetadata
} from '../../../shared/app-lifecycle/identity/fork-product-identity'
import { getRuntimeMetadataPath } from '../../../shared/remote-runtime/bootstrap/runtime-bootstrap'
import {
  RUNTIME_SOURCE_ID_ENV,
  RUNTIME_SOURCE_INCARNATION_ENV,
  RUNTIME_SOURCE_PROFILE_PATH_ENV
} from '../../../shared/remote-runtime/host-catalog/runtime-source-env'

// Session bindings and launch overrides another Orca app's terminal exports; any of them would route
// this CLI to that app's runtime or launch that app.
const SESSION_ENV_KEYS = [
  'ORCA_USER_DATA_PATH',
  'ORCA_DEV_USER_DATA_PATH',
  'ORCA_CLI_COMMAND',
  'ORCA_CLI_BIN_DIR',
  'ORCA_CLI_HANDOFF',
  'ORCA_TERMINAL_HANDLE',
  'ORCA_PANE_KEY',
  'ORCA_AGENT_SESSION_ID',
  'ORCA_AGENT_SESSION_SPAWN_TOKEN',
  'ORCA_STRUCTURED_SESSION',
  'ORCA_ENVIRONMENT',
  'ORCA_PAIRING_CODE',
  // RuntimeClient's fallback when ORCA_PAIRING_CODE is unset: the same remote route.
  'ORCA_REMOTE_PAIRING',
  'ORCA_OPEN_COMMAND',
  'ORCA_APP_EXECUTABLE',
  'ORCA_APP_EXECUTABLE_NEEDS_APP_ROOT',
  RUNTIME_SOURCE_ID_ENV,
  RUNTIME_SOURCE_INCARNATION_ENV,
  RUNTIME_SOURCE_PROFILE_PATH_ENV
]

function profileRunsThisProduct(userDataPath: string): boolean {
  try {
    const metadata: unknown = JSON.parse(readFileSync(getRuntimeMetadataPath(userDataPath), 'utf8'))
    return isForkRuntimeMetadata(metadata)
  } catch {
    return false
  }
}

/**
 * Inherited Orca session state is trusted only with a positive claim that this product set it: the
 * desktop's product marker, or a profile whose live runtime is this product's. Anything else (an
 * upstream Orca terminal, its worktree or custom profile) leaves a plain shell aimed at this product.
 */
export function dropForeignOrcaSessionEnv(env: NodeJS.ProcessEnv): boolean {
  if (hasForkProductIdentity(env)) {
    return false
  }
  const userDataPath = env.ORCA_USER_DATA_PATH
  const keepProfile = Boolean(userDataPath && profileRunsThisProduct(userDataPath))
  let dropped = false
  for (const key of SESSION_ENV_KEYS) {
    if (env[key] === undefined || (keepProfile && key === 'ORCA_USER_DATA_PATH')) {
      continue
    }
    delete env[key]
    dropped = true
  }
  return dropped
}
