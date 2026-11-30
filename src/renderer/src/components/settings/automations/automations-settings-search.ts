import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import { translateSearchKeyword } from '../search/settings-search-keywords'
import { SIDEBAR_DESTINATION_ROWS_AVAILABLE } from '../../../../../shared/workflow/workflow-fork-surfaces'

// The workflow fork hides the Show automations button switch, so it is not indexed.
export const getAutomationsSettingsSearchEntries = createLocalizedCatalog(() =>
  SIDEBAR_DESTINATION_ROWS_AVAILABLE
    ? [
        {
          title: translate(
            'auto.components.settings.automations.d92f253d2d',
            'Show automations button'
          ),
          description: translate(
            'auto.components.settings.automations.showButtonDescription',
            'Show the Automations shortcut in the sidebar.'
          ),
          keywords: [
            ...translateSearchKeyword(
              'auto.components.settings.automations.keywordAutomations',
              'automations'
            ),
            ...translateSearchKeyword(
              'auto.components.settings.automations.keywordSchedule',
              'schedule'
            ),
            ...translateSearchKeyword('auto.components.settings.automations.keywordAgent', 'agent'),
            ...translateSearchKeyword('auto.components.settings.automations.keywordRuns', 'runs')
          ]
        }
      ]
    : []
)
