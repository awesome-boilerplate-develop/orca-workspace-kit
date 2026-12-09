import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupRuleDecision
} from '../../../../../../shared/workflow/workspace-setup-draft'
import {
  brokenTeamDocLinks,
  teamDocsSourceOfLink,
  type RulesTeamDocsSource
} from '../../../../../../shared/workflow/workspace-setup-rules-team-docs'

/** What a Rules row shows about team docs (3.5): the doc a suggestion came from, a link into a later clone, a broken link. */
export type RuleDocMark = {
  /** Shown while the row is a suggestion; never written. */
  source: string | null
  afterApply: boolean
  broken: boolean
}

/** The marks of every row that has one, from the draft and the current sources. */
export function ruleDocMarks(
  draft: WorkspaceSetupDraft,
  sources: readonly RulesTeamDocsSource[]
): (row: WorkspaceSetupRuleDecision) => RuleDocMark | null {
  const broken = new Set(brokenTeamDocLinks(draft).map((row) => row.id))
  return (row) => {
    const source = row.origin === 'suggested' && row.source ? row.source : null
    const link = row.action === 'doc-link' ? teamDocsSourceOfLink(row.title, sources) : null
    const mark = {
      source,
      afterApply: link?.status === 'after-apply',
      broken: broken.has(row.id)
    }
    return mark.source || mark.afterApply || mark.broken ? mark : null
  }
}

/** The pill beside a doc link into a source cloned on Apply. */
export function AfterApplyPill(): React.JSX.Element {
  const t = useTranslate()
  return (
    <Badge variant="secondary" data-setup-rule-after-apply>
      {t('workflow.setup.rules.afterApplyPill', 'after Apply')}
    </Badge>
  )
}

/** Under a row's text: "from <file>", and for a broken link the reason with Remove link (never removed for the member). */
export function RuleDocMarkLines({
  mark,
  row,
  onRemove
}: {
  mark: RuleDocMark
  row: WorkspaceSetupRuleDecision
  onRemove: (row: WorkspaceSetupRuleDecision) => void
}): React.JSX.Element | null {
  const t = useTranslate()
  if (!mark.source && !mark.broken) {
    return null
  }
  return (
    <>
      {mark.source ? (
        <span className="font-mono text-2xs text-muted-foreground" data-setup-rule-source>
          {t('workflow.setup.rules.fromSource', 'from {{file}}', { file: mark.source })}
        </span>
      ) : null}
      {mark.broken ? (
        <span
          className="flex flex-wrap items-center gap-2 text-xs text-status-warning-text"
          role="status"
          data-setup-rule-broken-note
        >
          {t('workflow.setup.rules.brokenDocLink', 'This doc is no longer in the workspace.')}
          <Button type="button" size="xs" variant="outline" onClick={() => onRemove(row)}>
            {t('workflow.setup.rules.removeLink', 'Remove link')}
          </Button>
        </span>
      ) : null}
    </>
  )
}

/** The Rules step's status line (3.5): how many doc links point into removed team docs, and Show for the first. */
export function BrokenDocLinksNotice({
  draft
}: {
  draft: WorkspaceSetupDraft
}): React.JSX.Element | null {
  const t = useTranslate()
  const broken = brokenTeamDocLinks(draft)
  if (broken.length === 0) {
    return null
  }
  const show = (): void => {
    const row = document.querySelector<HTMLElement>(
      `[data-setup-rule="${CSS.escape(broken[0].id)}"]`
    )
    row?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    row?.querySelector<HTMLElement>('[data-setup-rule-text]')?.focus({ preventScroll: true })
  }
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-2 rounded-md border border-status-warning-border bg-status-warning-background px-3 py-2 text-xs text-status-warning-text"
      data-setup-rules-broken-links={broken.length}
    >
      <span className="min-w-0 flex-1">
        {t(
          'workflow.setup.rules.brokenDocLinks',
          '{{count}} doc links point to team knowledge you removed in Knowledge.',
          {
            count: broken.length,
            defaultValue_one:
              '{{count}} doc link points to team knowledge you removed in Knowledge.'
          }
        )}
      </span>
      <Button type="button" size="xs" variant="outline" onClick={show}>
        {t('workflow.setup.rules.showBrokenLink', 'Show')}
      </Button>
    </div>
  )
}
