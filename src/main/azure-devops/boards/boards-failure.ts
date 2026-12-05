import type {
  AzureDevOpsFailure,
  AzureDevOpsFailureField,
  AzureDevOpsFailureReason,
  AzureDevOpsResult
} from '../../../shared/work-source/azure-devops-boards-types'

const FIELD_BY_REASON: Record<AzureDevOpsFailureReason, AzureDevOpsFailureField> = {
  'invalid-url': 'url',
  'not-azure-devops': 'url',
  unreachable: 'url',
  unauthorized: 'credential',
  forbidden: 'credential',
  'missing-work-items-scope': 'credential',
  'no-projects': 'credential',
  'pat-required': 'credential',
  'pat-unreadable': 'credential',
  'az-not-installed': 'azure-cli',
  'az-not-signed-in': 'azure-cli',
  'az-no-access': 'azure-cli',
  'az-failed': 'azure-cli',
  'account-not-found': 'general',
  'not-found': 'scope',
  'server-error': 'general'
}

export class AzureDevOpsFailureError extends Error {
  readonly failure: AzureDevOpsFailure

  constructor(
    reason: AzureDevOpsFailureReason,
    message: string,
    extra: Pick<AzureDevOpsFailure, 'signedInAs' | 'tenantId'> = {}
  ) {
    super(message)
    this.name = 'AzureDevOpsFailureError'
    this.failure = { ok: false, reason, field: FIELD_BY_REASON[reason], message, ...extra }
  }
}

export async function toAzureDevOpsResult<T extends object>(
  run: () => Promise<T>
): Promise<AzureDevOpsResult<T>> {
  try {
    return { ok: true, ...(await run()) }
  } catch (error) {
    if (error instanceof AzureDevOpsFailureError) {
      return error.failure
    }
    return {
      ok: false,
      reason: 'server-error',
      field: 'general',
      message: 'Azure DevOps request failed unexpectedly.'
    }
  }
}
