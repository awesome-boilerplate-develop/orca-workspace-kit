import { translate } from '@/i18n/i18n'
import type {
  AzureDevOpsAccount,
  AzureDevOpsCredentialInput,
  AzureDevOpsFailure
} from '../../../../../../../shared/work-source/azure-devops-boards-types'
import type { WorkSourceAccountOption, WorkSourceFailure } from '../work-source-provider'

/** The form field each failure sits under, per the Boards client's `field`. */
const FIELD_KEYS: Record<AzureDevOpsFailure['field'], string> = {
  url: 'url',
  credential: 'token',
  'azure-cli': 'auth',
  scope: 'token',
  general: 'url'
}

export function azureCliLoginCommand(tenantId: string): string {
  return `az login --tenant ${tenantId} --allow-no-subscriptions`
}

export function fail(error: AzureDevOpsFailure): WorkSourceFailure {
  const notSignedIn = error.reason === 'az-not-signed-in' && error.tenantId
  return {
    ok: false,
    error: notSignedIn
      ? translate(
          'workflow.setup.workSource.azureTenantNotSignedIn',
          'Azure CLI is not signed in to the directory of this organization ({{tenant}}). Sign in to it, or use a personal access token.',
          { tenant: error.tenantId }
        )
      : error.message,
    field: FIELD_KEYS[error.field],
    ...(notSignedIn && error.tenantId ? { command: azureCliLoginCommand(error.tenantId) } : {})
  }
}

export function accountOf(account: AzureDevOpsAccount): WorkSourceAccountOption {
  const who = account.user.email ?? account.user.displayName
  return {
    id: account.id,
    label: account.organization ?? new URL(account.url).host,
    detail: [
      account.url.replace(/^https?:\/\//, ''),
      who,
      account.auth === 'azure-cli' ? 'Azure CLI' : 'PAT',
      account.tenantId
        ? translate('workflow.setup.workSource.directory', 'Directory {{name}}', {
            name: account.tenantName ?? account.tenantId
          })
        : null
    ]
      .filter(Boolean)
      .join(' · '),
    host: new URL(account.url).host,
    url: account.url,
    account: who,
    hosting: account.hosting,
    auth: account.auth,
    ...(account.signedIn ? {} : { expired: true })
  }
}

export function credentialOf(values: Record<string, string>): AzureDevOpsCredentialInput {
  const server = values.hosting === 'server'
  const auth = server ? 'pat' : values.auth === 'azure-cli' ? 'azure-cli' : 'pat'
  return {
    hosting: server ? 'server' : 'services',
    url: values.url.trim(),
    auth,
    ...(auth === 'pat' ? { pat: values.token.trim() } : {})
  }
}

export const projectsReadable = (count: number): string =>
  translate('workflow.setup.workSource.projectsReadable', '{{count}} projects readable', { count })
