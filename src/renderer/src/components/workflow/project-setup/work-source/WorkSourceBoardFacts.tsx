import type React from 'react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'

/** The chosen board's item count and the link that opens it on the provider's site. */
export function WorkSourceBoardFacts({
  providerName,
  count,
  url
}: {
  providerName: string
  count: number | null
  url: string | null
}): React.JSX.Element | null {
  const t = useTranslate()
  if (count === null && !url) {
    return null
  }
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {count !== null ? (
        <span role="status">
          {t('workflow.setup.workSource.countReadable', '{{count}} work items readable.', {
            count
          })}
        </span>
      ) : null}
      {url ? (
        <Button
          type="button"
          size="inlineText"
          variant="link-underlined"
          onClick={() => openAppHttpLink(url, { destination: 'system' })}
        >
          {t('workflow.setup.workSource.openInProvider', 'Open in {{provider}} ↗', {
            provider: providerName
          })}
        </Button>
      ) : null}
    </p>
  )
}
