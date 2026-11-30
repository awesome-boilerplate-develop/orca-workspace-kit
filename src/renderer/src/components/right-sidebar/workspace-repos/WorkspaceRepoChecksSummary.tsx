import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'

/** The repos without a Checks card: lookups that failed (with Retry), then repos with no pull request. */
export function WorkspaceRepoChecksSummary({
  unavailable,
  withoutReview,
  refreshing,
  onRetry
}: {
  unavailable: number
  withoutReview: number
  refreshing: boolean
  onRetry: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <>
      {unavailable > 0 ? (
        <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground">
          <span className="min-w-0 flex-1">
            {t(
              'workflow.workspaceRepos.reviewUnavailable',
              'Pull requests could not be checked for {{count}} repositories',
              {
                count: unavailable,
                defaultValue_one: 'Pull requests could not be checked for {{count}} repository'
              }
            )}
          </span>
          <Button type="button" variant="ghost" size="xs" onClick={onRetry} disabled={refreshing}>
            {t('workflow.workspaceRepos.retry', 'Retry')}
          </Button>
        </div>
      ) : null}
      {withoutReview > 0 ? (
        <div className="px-2 py-1.5 text-xs text-muted-foreground">
          {t(
            'workflow.workspaceRepos.withoutReview',
            '{{count}} repositories without a pull request',
            {
              count: withoutReview,
              defaultValue_one: '{{count}} repository without a pull request'
            }
          )}
        </div>
      ) : null}
    </>
  )
}
