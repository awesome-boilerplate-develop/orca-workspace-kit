import { createLocalizedCatalog } from '@/i18n/localized-catalog'
import { translate } from '@/i18n/i18n'
import { translateSearchKeyword } from '../search/settings-search-keywords'
import { SIDEBAR_DESTINATION_ROWS_AVAILABLE } from '../../../../../shared/workflow/workflow-fork-surfaces'

export const getArtifactsSettingsSearchEntries = createLocalizedCatalog(() => [
  {
    title: translate(
      'auto.components.settings.artifacts.allowPublishing',
      'Allow publishing public artifact links'
    ),
    description: translate(
      'auto.components.settings.artifacts.allowPublishingSearchDescription',
      'Allow Orca to publish HTML and Markdown files as public links.'
    ),
    keywords: [
      ...translateSearchKeyword('auto.components.settings.artifacts.keywordArtifacts', 'artifacts'),
      ...translateSearchKeyword('auto.components.settings.artifacts.keywordShare', 'share'),
      ...translateSearchKeyword('auto.components.settings.artifacts.keywordPublish', 'publish'),
      ...translateSearchKeyword('auto.components.settings.artifacts.keywordPublic', 'public'),
      ...translateSearchKeyword(
        'auto.components.settings.artifacts.keywordPermission',
        'permission'
      )
    ]
  },
  // The workflow fork hides the Show artifacts button switch, so it is not indexed.
  ...(SIDEBAR_DESTINATION_ROWS_AVAILABLE
    ? [
        {
          title: translate(
            'auto.components.settings.artifacts.09f41ce46c',
            'Show artifacts button'
          ),
          description: translate(
            'auto.components.settings.artifacts.showButtonDescription',
            'Show the Artifacts shortcut in the sidebar.'
          ),
          keywords: [
            ...translateSearchKeyword(
              'auto.components.settings.artifacts.keywordArtifacts',
              'artifacts'
            ),
            ...translateSearchKeyword('auto.components.settings.artifacts.keywordShare', 'share'),
            ...translateSearchKeyword('auto.components.settings.artifacts.keywordHtml', 'HTML'),
            ...translateSearchKeyword(
              'auto.components.settings.artifacts.keywordMarkdown',
              'Markdown'
            ),
            ...translateSearchKeyword('auto.components.settings.artifacts.keywordUpload', 'upload')
          ]
        }
      ]
    : [])
])
