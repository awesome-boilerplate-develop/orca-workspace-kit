import { cancelUnreadResponseBody } from '../../lib/unread-response-body'

const DISCOVERY_TIMEOUT_MS = 10_000
const NIL_TENANT = '00000000-0000-0000-0000-000000000000'
// Organizations backed by a personal Microsoft account have no directory of their own: az signs in to this tenant.
const PERSONAL_ACCOUNT_TENANT = '9188040d-6c67-4c5b-b112-36a304b66dad'
const TENANT_PATTERN = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

/** Anonymous request: Azure DevOps names the owning tenant in `x-vss-resourcetenant` even on the sign-in redirect. */
export async function discoverAzureDevOpsTenant(organizationUrl: string): Promise<string | null> {
  try {
    const response = await fetch(`${organizationUrl.replace(/\/+$/, '')}/_apis/connectionData`, {
      method: 'GET',
      redirect: 'manual',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(DISCOVERY_TIMEOUT_MS)
    })
    await cancelUnreadResponseBody(response)
    const tenant = response.headers.get('x-vss-resourcetenant')?.trim().toLowerCase()
    if (!tenant || !TENANT_PATTERN.test(tenant)) {
      return null
    }
    return tenant === NIL_TENANT ? PERSONAL_ACCOUNT_TENANT : tenant
  } catch {
    return null
  }
}
