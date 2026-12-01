import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync
} from 'node:fs'
import path from 'node:path'

import {
  FORK_PRODUCT_IDENTITY,
  UPSTREAM_PRODUCT_IDENTITY
} from '../../../../src/shared/app-lifecycle/identity/fork-product-identity.ts'

// A dev profile this product created; a custom root without it is someone else's folder.
export const FORK_DEV_PROFILE_OWNER_FILE = 'orca-workspace-kit-profile.json'

function appDataDir(env, platform) {
  if (platform === 'darwin') {
    return path.join(env.HOME ?? '', 'Library', 'Application Support')
  }
  if (platform === 'win32') {
    return env.APPDATA ?? path.join(env.USERPROFILE ?? '', 'AppData', 'Roaming')
  }
  return env.XDG_CONFIG_HOME || path.join(env.HOME ?? '', '.config')
}

// Symlinks resolve to their target: a link into upstream's profile is upstream's profile.
function canonical(target, platform) {
  let existing = path.resolve(target)
  const rest = []
  while (!existsSync(existing) && path.dirname(existing) !== existing) {
    rest.unshift(path.basename(existing))
    existing = path.dirname(existing)
  }
  let resolved = existing
  try {
    resolved = realpathSync.native(existing)
  } catch {}
  const full = path.join(resolved, ...rest)
  return platform === 'linux' ? full : full.toLowerCase()
}

function isWithin(root, candidate) {
  return candidate === root || candidate.startsWith(root + path.sep)
}

function isEmptyOrMissing(dir) {
  try {
    return readdirSync(dir).length === 0
  } catch (error) {
    return error?.code === 'ENOENT'
  }
}

function hasOwnerMarker(dir) {
  try {
    return (
      JSON.parse(readFileSync(path.join(dir, FORK_DEV_PROFILE_OWNER_FILE), 'utf8')).productId ===
      FORK_PRODUCT_IDENTITY.appId
    )
  } catch {
    return false
  }
}

/** Why refused, or null when this product may write `userDataPath`. */
export function describeForeignDevProfile(
  userDataPath,
  { env = process.env, platform = process.platform } = {}
) {
  const appData = canonical(appDataDir(env, platform), platform)
  const candidate = canonical(userDataPath, platform)
  const upstreamRoots = [
    ...UPSTREAM_PRODUCT_IDENTITY.userDataDirNames,
    UPSTREAM_PRODUCT_IDENTITY.devWorktreeProfilesDirName
  ].map((name) => canonical(path.join(appData, name), platform))
  if (upstreamRoots.some((root) => isWithin(root, candidate))) {
    return `${userDataPath} is upstream Orca's profile`
  }
  const forkRoots = [
    FORK_PRODUCT_IDENTITY.devUserDataDirName,
    FORK_PRODUCT_IDENTITY.devWorktreeProfilesDirName
  ].map((name) => canonical(path.join(appData, name), platform))
  if (forkRoots.some((root) => isWithin(root, candidate))) {
    return null
  }
  if (hasOwnerMarker(userDataPath) || isEmptyOrMissing(userDataPath)) {
    return null
  }
  return `${userDataPath} already holds data ${FORK_PRODUCT_IDENTITY.productName} did not create`
}

/** Refuses a foreign profile before anything writes it, and marks a new custom one as this product's. */
export function claimForkDevProfile(userDataPath, options = {}) {
  const refusal = describeForeignDevProfile(userDataPath, options)
  if (refusal) {
    throw new Error(
      `[orca-dev] Refusing dev profile: ${refusal}. Pick another ORCA_DEV_USER_DATA_PATH.`
    )
  }
  if (!hasOwnerMarker(userDataPath)) {
    mkdirSync(userDataPath, { recursive: true, mode: 0o700 })
    writeFileSync(
      path.join(userDataPath, FORK_DEV_PROFILE_OWNER_FILE),
      `${JSON.stringify({ productId: FORK_PRODUCT_IDENTITY.appId }, null, 2)}\n`,
      { mode: 0o600 }
    )
  }
}
