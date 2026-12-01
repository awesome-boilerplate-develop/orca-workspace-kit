import type React from 'react'
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { JsonCardIssue } from '../../../../../../shared/schema/json-card-parse'
import type { SetupChatDraftKind } from '../../../../../../shared/workspace-kit/setup-chat-prompts'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'

const MAX_ISSUES_SHOWN = 3

/**
 * The step's draft as Orca last read it for this launch: Plan ready · Review plan → (Start), Rule plan ready ·
 * Review rule plan (Rules), or its problems with Ask … to fix.
 */
export function SetupChatDraftState({
  stepId,
  read,
  ready,
  reviewed,
  agentLabel,
  busy,
  onReview,
  onFix
}: {
  stepId: 'start' | 'rules'
  read: WorkspaceSetupChatView['drafts'][SetupChatDraftKind] | null
  ready: boolean
  reviewed: boolean
  agentLabel: string
  busy: 'review' | 'fix' | 'retry' | null
  onReview: () => void
  onFix: () => void
}): React.JSX.Element | null {
  const t = useTranslate()
  if (!read || read.status === 'missing' || read.status === 'stale') {
    return null
  }
  if (read.status === 'invalid') {
    return (
      <PlanProblems
        title={
          stepId === 'start'
            ? t('workflow.setup.chat.planProblems', 'The setup plan has problems')
            : t('workflow.setup.chat.rulePlanProblems', 'The rule plan has problems')
        }
        issues={read.issues}
        agentLabel={agentLabel}
        busy={busy === 'fix'}
        onFix={onFix}
      />
    )
  }
  if (read.status !== 'valid' || !read.plan) {
    return (
      <p
        className="flex items-center gap-2 text-xs text-status-warning-text"
        data-setup-chat-plan="unreadable"
      >
        <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
        {read.status === 'too-large'
          ? t('workflow.setup.chat.planTooLarge', 'The plan file is too large for Orca to read.')
          : t(
              'workflow.setup.chat.planUnreadable',
              'Orca could not read the plan file: {{error}}',
              {
                error: read.message ?? read.status
              }
            )}
      </p>
    )
  }
  const plan = read.plan
  if (plan.kind === 'rule-plan') {
    // The table changes only on the member's Review (6C): a rewrite never lands while the member edits it.
    const summary = t(
      'workflow.setup.chat.rulePlanCounts',
      '{{items}} rules · {{questions}} open questions',
      { items: plan.items.length, questions: plan.questions?.length ?? 0 }
    )
    return (
      <div
        className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2"
        data-setup-chat-plan={ready ? 'rules-ready' : reviewed ? 'rules-reviewed' : 'rules'}
      >
        <Badge variant={ready ? 'secondary' : 'outline'}>
          {ready
            ? t('workflow.setup.chat.rulePlanReady', 'Rule plan ready')
            : t('workflow.setup.chat.rulePlanInTable', 'In the table')}
        </Badge>
        <span className="min-w-0 flex-1 text-sm">{summary}</span>
        {ready ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy !== null}
            onClick={onReview}
            data-setup-review-rules
          >
            {busy === 'review' ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <CheckCircle2 aria-hidden />
            )}
            {t('workflow.setup.chat.reviewRulePlan', 'Review rule plan')}
          </Button>
        ) : null}
      </div>
    )
  }
  const repos = plan.repos
  const summary = t(
    'workflow.setup.chat.planSummary',
    '{{count}} repositories · {{clones}} to clone',
    {
      count: repos.length,
      clones: repos.filter((repo) => repo.source === 'clone').length
    }
  )
  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2"
      data-setup-chat-plan={ready ? 'ready' : reviewed ? 'reviewed' : 'valid'}
    >
      <Badge variant={ready ? 'secondary' : 'outline'}>
        {ready
          ? t('workflow.setup.chat.planReady', 'Plan ready')
          : t('workflow.setup.chat.planReviewed', 'Plan reviewed')}
      </Badge>
      <span className="min-w-0 flex-1 text-sm">{summary}</span>
      <Button type="button" size="sm" variant="outline" disabled={busy !== null} onClick={onReview}>
        {busy === 'review' ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {ready
          ? t('workflow.setup.chat.reviewPlan', 'Review plan')
          : t('workflow.setup.chat.reviewAgain', 'Review again')}
        <ArrowRight aria-hidden />
      </Button>
    </div>
  )
}

function PlanProblems({
  title,
  issues,
  agentLabel,
  busy,
  onFix
}: {
  title: string
  issues: readonly JsonCardIssue[]
  agentLabel: string
  busy: boolean
  onFix: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const shown = issues.slice(0, MAX_ISSUES_SHOWN)
  return (
    <div
      className="flex flex-col gap-1.5 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2"
      data-setup-chat-plan="problems"
    >
      <div className="flex flex-wrap items-center gap-2">
        <AlertTriangle className="size-4 shrink-0 text-destructive" aria-hidden />
        <span className="min-w-0 flex-1 text-sm">
          {title}
          {issues.length > 0 ? ` (${issues.length})` : ''}
        </span>
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onFix}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {t('workflow.setup.chat.askToFix', 'Ask {{agent}} to fix', { agent: agentLabel })}
        </Button>
      </div>
      {shown.length > 0 ? (
        <ul className="list-disc pl-5 text-xs">
          {shown.map((issue) => (
            <li key={`${issue.field}:${issue.message}`}>
              <span className="font-mono">{issue.field}</span>: {issue.message}
            </li>
          ))}
          {issues.length > shown.length ? (
            <li className="list-none text-muted-foreground">
              {t('workflow.setup.chat.moreIssues', 'and {{count}} more', {
                count: issues.length - shown.length
              })}
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  )
}
