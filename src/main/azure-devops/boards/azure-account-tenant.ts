import type { AzureDevOpsAccount } from '../../../shared/work-source/azure-devops-boards-types'
import { setAzureDevOpsAccountTenant } from './account-store'
import { readAzureCliDirectoryName } from './azure-cli-token'
import { discoverAzureDevOpsTenant } from './azure-tenant-discovery'

/** The directory an Azure CLI account reads through; an account saved before tenants were kept learns it on first use. */
export async function resolveAzureCliTenant(account: AzureDevOpsAccount): Promise<string | null> {
  if (account.tenantId) {
    return account.tenantId
  }
  const tenantId =
    account.hosting === 'services' ? await discoverAzureDevOpsTenant(account.url) : null
  if (!tenantId) {
    return null
  }
  const tenantName = (await readAzureCliDirectoryName(tenantId)) ?? undefined
  await setAzureDevOpsAccountTenant(account.id, { tenantId, tenantName })
  return tenantId
}
