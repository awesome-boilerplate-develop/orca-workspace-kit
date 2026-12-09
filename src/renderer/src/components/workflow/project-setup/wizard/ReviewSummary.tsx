import { skillsReviewText } from '../skills/skills-review-text'
import type React from 'react'
import { useId, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import { includedDraftRepos } from '../../../../../../shared/workflow/workspace-setup-draft'
import { draftTeamDocsEntries } from '../../../../../../shared/workflow/workspace-setup-draft-checks'
import { teamDocsWhere } from '../../../../../../shared/workflow/workspace-setup-team-docs-source'
import { workSourceSummary } from '../../../../../../shared/workflow/workspace-setup-work-source'
import { ruleTableTotals } from '../../../../../../shared/workflow/workspace-setup-rule-outputs'
import type {
  WorkspaceSetupApplyTask,
  WorkspaceSetupPlan
} from '../../../../../../shared/workflow/workspace-setup-plan'
import type { WorkspaceSetupStepId } from '../../../../../../shared/workflow/workspace-setup-session'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import { workspaceSetupStepLabel } from '@/store/slices/ui/ui-slice-workspace-setup-actions'
import { TaskChangeBadge } from '../sections/SetupFilePreview'

type SummaryLine = {
  stepId: WorkspaceSetupStepId
  text: string | string[]
  /** The line's name when it is not its step's. */
  label?: string
}

/** The Docs lines: Personal docs, then one line per team docs entry (whole workspace first). */
function docsLines(draft: WorkspaceSetupDraft, t: ReturnType<typeof useTranslate>): string[] {
  const entries = draftTeamDocsEntries(draft)
  if (entries.length === 0) {
    return [t('workflow.setup.review.teamNone', 'Personal docs · no team knowledge')]
  }
  return [
    t('workflow.setup.review.personal', 'Personal docs'),
    ...entries.map((entry) =>
      entry.repoPath === null
        ? t('workflow.setup.review.teamWhole', 'Team knowledge, whole workspace · {{where}}', {
            where: teamDocsWhere(entry.docs)
          })
        : t('workflow.setup.review.teamRepo', 'Repo knowledge, {{repo}} · {{where}}', {
            repo: entry.repoPath,
            where: teamDocsWhere(entry.docs)
          })
    )
  ]
}

/** 3.9 Rules line: what the Rules pane holds that Apply writes (saved rules of a rerun included). */
function rulesText(
  draft: WorkspaceSetupDraft,
  skipped: readonly WorkspaceSetupStepId[],
  t: ReturnType<typeof useTranslate>
): string {
  if (skipped.includes('rules') || draft.rules.skipped) {
    return t('workflow.setup.review.rulesNone', 'No rules — skipped')
  }
  const totals = ruleTableTotals(draft)
  const parts = [
    t('workflow.setup.review.ruleFiles', '{{count}} rule files', {
      count: totals.ruleFiles,
      defaultValue_one: '{{count}} rule file'
    }),
    t('workflow.setup.review.ruleEveryTask', '{{count}} every-task', {
      count: totals.everyTask
    }),
    t('workflow.setup.review.ruleDocLinks', '{{count}} doc links', {
      count: totals.docLinks,
      defaultValue_one: '{{count}} doc link'
    }),
    ...(totals.leftOut > 0
      ? [
          t('workflow.setup.review.ruleLeftOut', '{{count}} suggestions left out', {
            count: totals.leftOut,
            defaultValue_one: '{{count}} suggestion left out'
          })
        ]
      : []),
    ...(totals.skillMerges > 0
      ? [
          t('workflow.setup.review.ruleSkills', '{{count}} skill merges not written yet', {
            count: totals.skillMerges
          })
        ]
      : [])
  ]
  return parts.join(', ')
}

function summaryLines(
  draft: WorkspaceSetupDraft,
  skipped: readonly WorkspaceSetupStepId[],
  plan: WorkspaceSetupPlan | null,
  t: ReturnType<typeof useTranslate>
): SummaryLine[] {
  const repos = includedDraftRepos(draft)
  const single = draft.kind === 'single-repo'
  const gitRow = plan?.tasks.find((task) => task.id === 'git-init') ?? null
  // The same row switches a folder project on a Git root to Git; only a root without Git is initialized.
  const gitInit =
    gitRow !== null &&
    plan?.tasks.every((task) => task.id !== 'git-init' || task.label === 'git init')
  const gitSwitch = gitRow !== null && !gitInit
  const claudeImport = plan?.tasks.some((task) => task.id === 'claude-import' && task.changed)
  return [
    single
      ? {
          stepId: 'repository',
          text: t('workflow.setup.review.repo', 'This repository · {{roles}}', {
            roles: repos[0]?.roles.join(', ') || '—'
          })
        }
      : {
          stepId: 'repositories',
          text: t('workflow.setup.review.repos', '{{count}} repositories · {{clone}} to clone', {
            count: repos.length,
            clone: repos.filter((repo) => repo.clone).length
          })
        },
    single
      ? {
          stepId: 'local-files',
          text: t(
            'workflow.setup.review.local',
            '.workspace/ and .personal-docs/ kept out of Git locally'
          )
        }
      : {
          stepId: 'workspace-git',
          text: gitInit
            ? t(
                'workflow.setup.review.gitInit',
                'git init (local, no remote) · Aurox block in .gitignore'
              )
            : gitSwitch
              ? t(
                  'workflow.setup.review.gitSwitch',
                  'Aurox lists the root as a Git project · Aurox block in .gitignore'
                )
              : t('workflow.setup.review.gitBlock', 'Aurox block in .gitignore')
        },
    { stepId: 'docs', text: docsLines(draft, t) },
    ...(single ? [] : [{ stepId: 'skills' as const, text: skillsReviewText(draft, skipped, t) }]),
    { stepId: 'rules', text: rulesText(draft, skipped, t) },
    {
      stepId: 'work-source',
      label: t('workflow.setup.review.board', 'Board'),
      text: draft.workSource
        ? workSourceSummary(draft.workSource)
        : t('workflow.setup.review.boardNone', 'No board connected — skipped')
    },
    {
      stepId: 'agent-instructions',
      text: claudeImport
        ? t(
            'workflow.setup.review.instructionsImport',
            'AGENTS.md block · @AGENTS.md added to {{file}}',
            {
              file:
                draft.agentInstructions.claudeCheck?.status === 'needs-import'
                  ? draft.agentInstructions.claudeCheck.target
                  : 'CLAUDE.md'
            }
          )
        : t('workflow.setup.review.instructions', 'AGENTS.md block · .workspace/instructions.md')
    }
  ]
}

function PlannedTask({
  task,
  preview
}: {
  task: WorkspaceSetupApplyTask
  preview: string | null
}): React.JSX.Element {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const previewId = useId()
  return (
    <li className="flex flex-col gap-1 px-4 py-2.5" data-setup-task={task.id}>
      <div className="flex flex-wrap items-center gap-2">
        <TaskChangeBadge task={task} />
        <span className="min-w-0 flex-1 font-mono text-xs break-all">{task.label}</span>
        {preview !== null ? (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            aria-expanded={open}
            aria-controls={previewId}
            onClick={() => setOpen((value) => !value)}
          >
            <ChevronRight
              className={open ? 'rotate-90 transition-transform' : 'transition-transform'}
              aria-hidden
            />
            {t('workflow.setup.review.preview', 'Preview')}
          </Button>
        ) : null}
      </div>
      {task.error ? <p className="text-xs text-destructive">{task.error}</p> : null}
      {open && preview !== null ? (
        <pre
          id={previewId}
          tabIndex={0}
          className="max-h-64 overflow-auto rounded-md border border-border bg-muted/40 px-3 py-2 font-mono text-xs leading-relaxed whitespace-pre-wrap select-text scrollbar-sleek"
        >
          {preview}
        </pre>
      ) : null}
    </li>
  )
}

/** 3.9 Review: one line per section with Change, then every task Apply runs. */
export function ReviewSummary({
  draft,
  skippedStepIds,
  plan,
  pending,
  onChange
}: {
  draft: WorkspaceSetupDraft
  skippedStepIds: readonly WorkspaceSetupStepId[]
  plan: WorkspaceSetupPlan | null
  /** The list below is from the previous answers; a read for the current ones is running. */
  pending: boolean
  onChange: (stepId: WorkspaceSetupStepId) => void
}): React.JSX.Element {
  const t = useTranslate()
  const agentId = draft.agent.agentId
  return (
    <div className="flex flex-col gap-5">
      <ul className="divide-y divide-border rounded-lg border border-border">
        <li className="flex flex-col gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="w-36 shrink-0 text-sm font-medium">
              {workspaceSetupStepLabel('choose-ai')}
            </span>
            <span className="min-w-0 flex-1 text-sm">
              {agentId ? (isTuiAgent(agentId) ? getAgentLabel(agentId) : agentId) : '—'}
            </span>
            <Button type="button" size="xs" variant="outline" onClick={() => onChange('choose-ai')}>
              {t('workflow.setup.review.change', 'Change')}
            </Button>
          </div>
        </li>
        {summaryLines(draft, skippedStepIds, plan, t).map((line) => (
          <li
            key={line.stepId}
            className="flex flex-wrap items-center gap-3 px-4 py-3"
            data-setup-review-line={line.stepId}
          >
            <span className="w-36 shrink-0 text-sm font-medium">
              {line.label ?? workspaceSetupStepLabel(line.stepId)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col text-sm break-words">
              {[line.text].flat().map((text) => (
                <span key={text}>{text}</span>
              ))}
            </span>
            <Button
              type="button"
              size="xs"
              variant="outline"
              aria-label={t('workflow.setup.review.changeNamed', 'Change {{step}}', {
                step: line.label ?? workspaceSetupStepLabel(line.stepId)
              })}
              onClick={() => onChange(line.stepId)}
            >
              {t('workflow.setup.review.change', 'Change')}
            </Button>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        <h2 className="text-2xs font-semibold tracking-wider text-muted-foreground uppercase">
          {t('workflow.setup.review.tasks', 'What Apply does')}
        </h2>
        {pending && plan ? (
          <p className="text-xs text-muted-foreground" role="status">
            {t('workflow.setup.review.updating', 'Updating the list for your latest answers…')}
          </p>
        ) : null}
        {plan ? (
          <ol className="divide-y divide-border rounded-lg border border-border">
            {plan.tasks.map((task) => (
              <PlannedTask
                key={task.id}
                task={task}
                preview={
                  task.target === WORKSPACE_INSTRUCTIONS_PATH
                    ? plan.instructionsPreview
                    : task.preview
                }
              />
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t('workflow.setup.review.reading', 'Reading this workspace…')}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          {t('workflow.setup.review.noCommit', 'Aurox never commits or pushes.')}
        </p>
      </div>
    </div>
  )
}
