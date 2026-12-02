import type React from 'react'
import { useId, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import { includedDraftRepos } from '../../../../../../shared/workflow/workspace-setup-draft'
import { activeRuleFiles } from '../../../../../../shared/workflow/workspace-setup-draft-checks'
import { ruleTableOutputs } from '../../../../../../shared/workflow/workspace-setup-rule-outputs'
import type {
  WorkspaceSetupApplyTask,
  WorkspaceSetupPlan
} from '../../../../../../shared/workflow/workspace-setup-plan'
import type { WorkspaceSetupStepId } from '../../../../../../shared/workflow/workspace-setup-session'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import { workspaceSetupStepLabel } from '@/store/slices/ui/ui-slice-workspace-setup-actions'
import { TaskChangeBadge } from '../sections/SetupFilePreview'
import { useSavedRuleFiles } from '../sections/RulesSection'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'

type SummaryLine = { stepId: WorkspaceSetupStepId; text: string }

function teamDocsText(draft: WorkspaceSetupDraft, t: ReturnType<typeof useTranslate>): string {
  const team = draft.docs.team
  if (!team) {
    return t('workflow.setup.review.teamSkip', 'Personal docs · team docs skipped')
  }
  const where =
    'repo' in team
      ? [team.repo, team.path, team.branch].filter(Boolean).join(' · ')
      : 'folder' in team
        ? team.folder
        : team.externalFolder
  return t('workflow.setup.review.teamUse', 'Personal docs · team docs from {{where}}', { where })
}

/** What a rerun already has: rule files in `.workspace/rules/` and the every-task lines in the instructions. */
type SavedRules = { ruleFiles: number; everyTask: number }

/** 3.9 Rules line: what Apply writes from the table, and what it leaves out; on a rerun, after what is saved. */
function rulesText(
  draft: WorkspaceSetupDraft,
  skipped: readonly WorkspaceSetupStepId[],
  saved: SavedRules | null,
  t: ReturnType<typeof useTranslate>
): string {
  if (skipped.includes('rules') || draft.rules.skipped) {
    return t('workflow.setup.review.rulesNone', 'No rules — skipped')
  }
  const table = ruleTableOutputs(draft)
  const parts = [
    t('workflow.setup.review.ruleFiles', '{{count}} rule files', {
      count: activeRuleFiles(draft).length,
      defaultValue_one: '{{count}} rule file'
    }),
    t('workflow.setup.review.ruleEveryTask', '{{count}} every-task', {
      count: table.alwaysLines.length
    }),
    t('workflow.setup.review.ruleDocLinks', '{{count}} doc links', {
      count: table.docLinks.length,
      defaultValue_one: '{{count}} doc link'
    }),
    ...(table.leftOut > 0
      ? [
          t('workflow.setup.review.ruleLeftOut', '{{count}} suggestions left out', {
            count: table.leftOut,
            defaultValue_one: '{{count}} suggestion left out'
          })
        ]
      : []),
    ...(table.skillMerges > 0
      ? [
          t('workflow.setup.review.ruleSkills', '{{count}} skill merges not written yet', {
            count: table.skillMerges
          })
        ]
      : [])
  ]
  const added = parts.join(', ')
  if (!saved || saved.ruleFiles + saved.everyTask === 0) {
    return added
  }
  const savedText = t(
    'workflow.setup.review.ruleSaved',
    '{{count}} saved rule files, {{everyTask}} saved every-task',
    {
      count: saved.ruleFiles,
      everyTask: saved.everyTask,
      defaultValue_one: '{{count}} saved rule file, {{everyTask}} saved every-task'
    }
  )
  const nothingNew =
    table.alwaysLines.length + table.docLinks.length + activeRuleFiles(draft).length === 0
  return nothingNew
    ? t('workflow.setup.review.ruleSavedNothingNew', '{{saved}} · nothing new', {
        saved: savedText
      })
    : t('workflow.setup.review.ruleSavedAndNew', '{{saved}} · new: {{added}}', {
        saved: savedText,
        added
      })
}

function summaryLines(
  draft: WorkspaceSetupDraft,
  skipped: readonly WorkspaceSetupStepId[],
  saved: SavedRules | null,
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
                'git init (local, no remote) · Orca block in .gitignore'
              )
            : gitSwitch
              ? t(
                  'workflow.setup.review.gitSwitch',
                  'Orca lists the root as a Git project · Orca block in .gitignore'
                )
              : t('workflow.setup.review.gitBlock', 'Orca block in .gitignore')
        },
    { stepId: 'rules', text: rulesText(draft, skipped, saved, t) },
    { stepId: 'docs', text: teamDocsText(draft, t) },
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
  root,
  rerun,
  skippedStepIds,
  plan,
  pending,
  onChange
}: {
  draft: WorkspaceSetupDraft
  root: WorkspaceSetupRoot
  /** A rerun of a saved setup: the Rules line counts what is already saved. */
  rerun: boolean
  skippedStepIds: readonly WorkspaceSetupStepId[]
  plan: WorkspaceSetupPlan | null
  /** The list below is from the previous answers; a read for the current ones is running. */
  pending: boolean
  onChange: (stepId: WorkspaceSetupStepId) => void
}): React.JSX.Element {
  const t = useTranslate()
  const agentId = draft.agent.agentId
  const savedRuleFiles = useSavedRuleFiles({ root })
  const saved =
    rerun && savedRuleFiles
      ? { ruleFiles: savedRuleFiles.length, everyTask: draft.rules.alwaysLines?.length ?? 0 }
      : null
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
        {summaryLines(draft, skippedStepIds, saved, plan, t).map((line) => (
          <li
            key={line.stepId}
            className="flex flex-wrap items-center gap-3 px-4 py-3"
            data-setup-review-line={line.stepId}
          >
            <span className="w-36 shrink-0 text-sm font-medium">
              {workspaceSetupStepLabel(line.stepId)}
            </span>
            <span className="min-w-0 flex-1 text-sm break-words">{line.text}</span>
            <Button
              type="button"
              size="xs"
              variant="outline"
              aria-label={t('workflow.setup.review.changeNamed', 'Change {{step}}', {
                step: workspaceSetupStepLabel(line.stepId)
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
          {t('workflow.setup.review.noCommit', 'Orca never commits or pushes.')}
        </p>
      </div>
    </div>
  )
}
