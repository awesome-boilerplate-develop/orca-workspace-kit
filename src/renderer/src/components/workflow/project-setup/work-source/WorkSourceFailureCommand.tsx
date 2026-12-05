import type React from 'react'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useTranslate } from '@/i18n/use-translate'

/** The command that fixes a sign-in failure, with Check again to retry once the member ran it. */
export function WorkSourceFailureCommand({
  command,
  checking,
  onCheckAgain
}: {
  command: string
  checking: boolean
  onCheckAgain: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <span className="flex flex-wrap items-center gap-2">
      <code className="rounded-md border border-border bg-muted/40 px-2 py-1 font-mono text-xs break-all text-foreground">
        {command}
      </code>
      <Button type="button" size="xs" variant="outline" disabled={checking} onClick={onCheckAgain}>
        {checking ? <LoadingSpinner /> : null}
        {t('workflow.setup.workSource.checkAgain', 'Check again')}
      </Button>
    </span>
  )
}
