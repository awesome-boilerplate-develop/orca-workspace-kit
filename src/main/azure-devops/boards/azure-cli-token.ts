import { execFile } from 'node:child_process'
import { isRecord } from '../../../shared/agent-status/child-work/agent-status-child-work-value-guards'
import { withConfiguredProxyEnv } from '../../network/configured-proxy-child-env'

// Fixed first-party application ID of Azure DevOps.
export const AZURE_DEVOPS_RESOURCE_ID = '499b84ac-1321-427f-aa17-267ca6975798'

const AZ_TIMEOUT_MS = 30_000
const TOKEN_REUSE_MARGIN_MS = 5 * 60_000
const FALLBACK_TOKEN_LIFETIME_MS = 5 * 60_000

export type AzureCliTokenFailure = {
  reason: 'az-not-installed' | 'az-not-signed-in' | 'az-failed'
  message: string
}

export type AzureCliTokenResult =
  | { ok: true; accessToken: string }
  | ({ ok: false } & AzureCliTokenFailure)

const tokenCache: { value: { token: string; expiresAt: number } | null } = { value: null }

/** @internal - exposed for tests only */
export function _resetAzureCliTokenCache(): void {
  tokenCache.value = null
}

function runAz(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    // Arguments are fixed strings; Windows ships az as az.cmd, which only runs through a shell.
    execFile(
      'az',
      args,
      {
        encoding: 'utf-8',
        timeout: AZ_TIMEOUT_MS,
        shell: process.platform === 'win32',
        windowsHide: true,
        env: withConfiguredProxyEnv({ ...process.env, AZURE_CORE_NO_COLOR: 'true' })
      },
      (error, stdout) => (error ? reject(error) : resolve(stdout))
    )
  })
}

function stderrOf(error: unknown): string {
  return isRecord(error) && typeof error.stderr === 'string' ? error.stderr : String(error)
}

function isMissing(error: unknown): boolean {
  return (
    (isRecord(error) && error.code === 'ENOENT') ||
    /not recognized as an internal/i.test(stderrOf(error))
  )
}

export function classifyAzureCliFailure(error: unknown): AzureCliTokenFailure {
  if (isMissing(error)) {
    return {
      reason: 'az-not-installed',
      message: 'Azure CLI (az) is not installed. Install it, then run az login.'
    }
  }
  if (
    /az login|AADSTS|interactive authentication|no subscription|not logged in/i.test(
      stderrOf(error)
    )
  ) {
    return {
      reason: 'az-not-signed-in',
      message: 'Azure CLI is not signed in. Run az login, then try again.'
    }
  }
  return { reason: 'az-failed', message: 'Azure CLI could not provide a token. Run az login.' }
}

function expiryMs(parsed: Record<string, unknown>): number {
  const epochSeconds = Number(parsed.expires_on)
  if (Number.isFinite(epochSeconds) && epochSeconds > 0) {
    return epochSeconds * 1000
  }
  // Older az prints a local-time string without a zone.
  const local = typeof parsed.expiresOn === 'string' ? Date.parse(parsed.expiresOn) : Number.NaN
  return Number.isFinite(local) ? local : Date.now() + FALLBACK_TOKEN_LIFETIME_MS
}

/** The token stays in main memory for reuse until shortly before it expires; it is never persisted. */
export async function getAzureCliAccessToken(forceRefresh = false): Promise<AzureCliTokenResult> {
  const cached = tokenCache.value
  if (!forceRefresh && cached && cached.expiresAt - TOKEN_REUSE_MARGIN_MS > Date.now()) {
    return { ok: true, accessToken: cached.token }
  }
  try {
    const stdout = await runAz([
      'account',
      'get-access-token',
      '--resource',
      AZURE_DEVOPS_RESOURCE_ID,
      '--output',
      'json'
    ])
    const parsed: unknown = JSON.parse(stdout)
    if (!isRecord(parsed) || typeof parsed.accessToken !== 'string' || !parsed.accessToken) {
      return { ok: false, reason: 'az-failed', message: 'Azure CLI returned no access token.' }
    }
    tokenCache.value = { token: parsed.accessToken, expiresAt: expiryMs(parsed) }
    return { ok: true, accessToken: parsed.accessToken }
  } catch (error) {
    tokenCache.value = null
    return { ok: false, ...classifyAzureCliFailure(error) }
  }
}

export function clearAzureCliAccessToken(): void {
  tokenCache.value = null
}

export async function readAzureCliSignedInUser(): Promise<string | null> {
  try {
    const parsed: unknown = JSON.parse(await runAz(['account', 'show', '--output', 'json']))
    const user = isRecord(parsed) ? parsed.user : null
    return isRecord(user) && typeof user.name === 'string' ? user.name : null
  } catch {
    return null
  }
}
