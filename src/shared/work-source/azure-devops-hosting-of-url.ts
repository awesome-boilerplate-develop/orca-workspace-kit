import type { AzureDevOpsHosting } from './azure-devops-boards-types'

export function isAzureDevOpsServicesHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return host === 'dev.azure.com' || host.endsWith('.visualstudio.com')
}

const SERVICES_HOSTS = ['dev.azure.com', '.visualstudio.com']

/** The host is a proper prefix of a Services host, so the member is still typing it. */
function isTypingServicesHost(host: string): boolean {
  const [direct, suffix] = SERVICES_HOSTS as [string, string]
  if (direct.startsWith(host) && host !== direct) {
    return true
  }
  for (let length = 2; length < suffix.length; length += 1) {
    if (host.endsWith(suffix.slice(0, length)) && host.length > length) {
      return true
    }
  }
  return false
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
  return isTypingServicesHost(host.toLowerCase())
    ? null
    : isAzureDevOpsServicesHost(host)
      ? 'services'
      : 'server'
}
