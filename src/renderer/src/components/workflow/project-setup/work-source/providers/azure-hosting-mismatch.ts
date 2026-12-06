import { translate } from '@/i18n/i18n'
import { azureDevOpsHostingOfUrl } from '../../../../../../../shared/work-source/azure-devops-hosting-of-url'
import type { WorkSourceFieldNotice } from '../work-source-provider'

/** The typed URL belongs to the other Hosting than the selected one: offer the switch, never do it. */
export function azureHostingMismatchNotice(
  values: Record<string, string>
): WorkSourceFieldNotice | null {
  const typed = azureDevOpsHostingOfUrl(values.url ?? '')
  if (!typed || typed === values.hosting) {
    return null
  }
  if (typed === 'services') {
    const label = translate('workflow.setup.workSource.azureServices', 'Services (cloud)')
    return {
      title: translate(
        'workflow.setup.workSource.azureCloudAddress',
        'This is an Azure DevOps Services (cloud) address.'
      ),
      detail: translate(
        'workflow.setup.workSource.azureCloudAddressDetail',
        'Server (self-hosted) is for your own Azure DevOps Server.'
      ),
      actionLabel: translate('workflow.setup.workSource.switchTo', 'Switch to {{hosting}}', {
        hosting: label
      }),
      apply: { hosting: 'services', auth: values.token ? 'pat' : 'azure-cli' },
      announce: translate(
        'workflow.setup.workSource.hostingSwitched',
        'Hosting switched to {{hosting}}.',
        {
          hosting: label
        }
      ),
      focusKey: 'auth'
    }
  }
  const label = translate('workflow.setup.workSource.azureServer', 'Server (self-hosted)')
  return {
    title: translate(
      'workflow.setup.workSource.azureServerAddress',
      'This looks like an Azure DevOps Server address.'
    ),
    detail: translate(
      'workflow.setup.workSource.azureServerAddressDetail',
      'Services (cloud) is for dev.azure.com organizations.'
    ),
    actionLabel: translate('workflow.setup.workSource.switchTo', 'Switch to {{hosting}}', {
      hosting: label
    }),
    apply: { hosting: 'server' },
    announce: translate(
      'workflow.setup.workSource.hostingSwitched',
      'Hosting switched to {{hosting}}.',
      {
        hosting: label
      }
    ),
    focusKey: 'token'
  }
}
