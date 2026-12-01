import {
  FORK_LEGACY_IDENTITY,
  FORK_PRODUCT_IDENTITY
} from '../../../app-lifecycle/identity/fork-product-identity'

/** Orca's Claude status hooks as a plugin folder, for a Claude whose config folder Orca never hooked. */
export const CLAUDE_HOOK_PLUGIN_DIR_ENV = 'ORCA_CLAUDE_HOOK_PLUGIN_DIR'

export const CLAUDE_HOOK_PLUGIN_NAME = 'aurox-status-hooks'

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const ownedHookDir = (identity: { homeDirName: string; agentHookDirName: string }): string =>
  `${escapeRegExp(identity.homeDirName)}.{1,2}${escapeRegExp(identity.agentHookDirName)}`

/**
 * This product's own hook scripts (current and legacy), with either separator, raw or JSON-escaped. Every form it
 * writes names one: scripts, the native .exe beside them, and the decoded text of an encoded PowerShell hook.
 * Upstream Orca's hooks (`.orca/agent-hooks`) never match, so a config folder they hook still gets this plugin.
 */
export const CLAUDE_OWNED_HOOK_PATH_PATTERN = `${ownedHookDir(FORK_PRODUCT_IDENTITY)}|${ownedHookDir(FORK_LEGACY_IDENTITY)}`

/** An encoded PowerShell hook; its payload (base64 UTF-16LE) is decoded and checked against the owned path. */
export const CLAUDE_ENCODED_HOOK_TOKEN_PATTERN = String.raw`-EncodedCommand [A-Za-z0-9+/=]+`

function decodePowerShellPayload(base64: string): string | null {
  try {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
    return new TextDecoder('utf-16le').decode(bytes)
  } catch {
    return null
  }
}

/** Whether a Claude settings file already carries this product's hooks; the shell functions apply the same rule. */
export function claudeSettingsHoldOwnedHooks(settingsText: string): boolean {
  const owned = new RegExp(CLAUDE_OWNED_HOOK_PATH_PATTERN)
  if (owned.test(settingsText)) {
    return true
  }
  for (const token of settingsText.match(new RegExp(CLAUDE_ENCODED_HOOK_TOKEN_PATTERN, 'g')) ??
    []) {
    const decoded = decodePowerShellPayload(token.slice('-EncodedCommand '.length))
    if (decoded !== null && owned.test(decoded)) {
      return true
    }
  }
  return false
}
