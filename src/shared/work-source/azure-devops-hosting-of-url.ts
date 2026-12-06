import type { AzureDevOpsHosting } from './azure-devops-boards-types'

export function isAzureDevOpsServicesHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return host === 'dev.azure.com' || host.endsWith('.visualstudio.com')
}

/** Which hosting a typed http(s) URL belongs to; null while it is not a readable address yet. */
export function azureDevOpsHostingOfUrl(input: string): AzureDevOpsHosting | null {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    return null
  }
  const host = url.hostname
  if (!host.includes('.') && host !== 'localhost') {
    return null
  }
  if (host.endsWith('.')) {
    return null
  }
  return isAzureDevOpsServicesHost(host) ? 'services' : 'server'
}
