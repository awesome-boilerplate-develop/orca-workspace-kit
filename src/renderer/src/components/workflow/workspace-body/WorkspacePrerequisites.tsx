import { useState } from 'react'
import { ExternalLink, TriangleAlert, X } from 'lucide-react'
import { useAppStore } from '@/store'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { withForkProductName } from '../../../../../shared/app-lifecycle/identity/fork-product-identity'
import { useLandingPreflightRuntime } from '@/components/onboarding/landing/landing-preflight-runtime'
import {
  dismissPreflightIssue,
  isPreflightIssueDismissed
} from '@/components/onboarding/landing/landing-preflight-dismissal'

/**
 * Orca's Git / GitHub CLI checks (the same ones its Landing ran), before the first workspace is added: Git decides
 * whether a folder registers as a repository, and gh feeds pull requests and checks.
 */
export function WorkspacePrerequisites(): React.JSX.Element | null {
  const t = useTranslate()
  const repos = useAppStore((s) => s.repos)
  const { preflightIssues } = useLandingPreflightRuntime()
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(() => new Set())
  const visible = preflightIssues.filter(
    (issue) =>
      !dismissed.has(issue.id) && !(issue.dismissible && isPreflightIssueDismissed(issue.id, repos))
  )
  if (visible.length === 0) {
    return null
  }
  return (
    <div
      className="w-full space-y-2 rounded-lg border border-border bg-muted/40 p-3 text-left"
      data-workspace-prerequisites=""
    >
      {visible.map((issue) => (
        <div key={issue.id} className="flex items-start gap-2.5">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-status-warning" aria-hidden />
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-sm font-medium text-foreground">
              {withForkProductName(issue.title)}
            </p>
            <p className="text-xs text-muted-foreground">
              {withForkProductName(issue.description)}
            </p>
            <p className="mt-1 text-xs">
              <Button
                variant="link"
                size="inlineText"
                onClick={(event) => openAppHttpLink(issue.fixUrl, { event })}
              >
                {issue.fixLabel}
                <ExternalLink />
              </Button>
            </p>
          </div>
          {issue.dismissible ? (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={t('auto.components.Landing.preflightDismiss', 'Dismiss')}
              onClick={() => {
                dismissPreflightIssue(issue.id, repos)
                setDismissed((prev) => new Set(prev).add(issue.id))
              }}
            >
              <X />
            </Button>
          ) : null}
        </div>
      ))}
    </div>
  )
}
