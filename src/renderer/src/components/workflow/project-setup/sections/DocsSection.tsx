import type React from 'react'
import { useId } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupDraftRepo
} from '../../../../../../shared/workflow/workspace-setup-draft'
import {
  includedDraftRepos,
  teamDocsSourceOf
} from '../../../../../../shared/workflow/workspace-setup-draft'
import { teamDocsCounts } from '../../../../../../shared/workflow/workspace-setup-team-docs-source'
import type { WorkspaceTeamDocs } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import { isTeamDocsEmpty } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import { PERSONAL_DOCS_DIR } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import { TWO_COLUMN_CLASS } from '../settings/settings-topic-columns'
import type { WorkspaceSetupSectionProps } from './setup-section-props'
import { SECTION_PROBLEM_FIELDS, sectionProblems } from './setup-section-props'
import { BlockUndoButton, setupUndoCount } from './SetupUndoControls'
import { teamDocsFieldErrors } from './team-docs-fields'
import { TeamDocsForm } from './TeamDocsForm'
import { useDocsFolderPicker } from './use-docs-folder-picker'

type Docs = WorkspaceSetupDraft['docs']

/** A form nobody filled in yet: a repository URL entry, which is no docs until a field has text. */
const BLANK_DOCS: WorkspaceTeamDocs = { repo: '', url: '' }

function summaryText(t: Translate, counts: { whole: boolean; repos: number }): string {
  if (!counts.whole && counts.repos === 0) {
    return t(
      'workflow.setup.docsStep.summaryNone',
      'No team knowledge: agents read only personal docs.'
    )
  }
  const readOnly = t(
    'workflow.setup.docsStep.summaryReadOnly',
    'Read-only; Aurox never changes or checks them out.'
  )
  if (counts.whole && counts.repos > 0) {
    return `${t(
      'workflow.setup.docsStep.summaryBoth',
      'Team knowledge: whole workspace + {{count}} repositories.',
      {
        count: counts.repos,
        defaultValue_one: 'Team knowledge: whole workspace + {{count}} repository.'
      }
    )} ${readOnly}`
  }
  return counts.whole
    ? `${t('workflow.setup.docsStep.summaryWhole', 'Team knowledge: whole workspace.')} ${readOnly}`
    : `${t('workflow.setup.docsStep.summaryRepos', 'Repo knowledge: {{count}} repositories.', {
        count: counts.repos,
        defaultValue_one: 'Repo knowledge: {{count}} repository.'
      })} ${readOnly}`
}

/**
 * 3.6 Docs: personal docs always on; team docs one optional block: docs of the whole workspace, and (multi-repo) a
 * checklist of repositories with docs of their own. No switch and no required field: a filled form is docs.
 */
export function DocsSection({
  value,
  onEdit,
  context,
  showPersonalDocs = true,
  columns = false
}: WorkspaceSetupSectionProps<Docs> & {
  /** False on the settings page, which shows personal docs as its own row (Open in Explorer). */
  showPersonalDocs?: boolean
  /** Settings page: the whole-workspace form and the per-repository list sit side by side on a wide window. */
  columns?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const picker = useDocsFolderPicker(context.root)
  const single = context.draft.kind === 'single-repo'
  // Field problems sit under their fields; anything else about docs (a body that cannot render) is listed here.
  const problems = context.showErrors
    ? sectionProblems(context.problems, SECTION_PROBLEM_FIELDS.docs).filter(
        (problem) =>
          !problem.field.startsWith('docs.team.') && !problem.field.startsWith('docs.repos.')
      )
    : []
  const whole = value.team ?? BLANK_DOCS
  const wholeRepo =
    value.team && 'repo' in value.team && !isTeamDocsEmpty(value.team) ? value.team.repo : null
  // The repository that holds the whole-workspace docs is not offered again.
  const repos = includedDraftRepos(context.draft).filter((repo) => repo.path !== wholeRepo)
  // One repository has no blocks to tell apart: the step's own button covers it.
  const wholeUndo =
    !single && setupUndoCount(context.undo, context.draft, { kind: 'docs-whole' }) > 0
  const wholeUndoName = t('workflow.setup.undo.wholeWorkspace', 'Whole workspace')
  const setRepoDocs = (path: string, docs: WorkspaceTeamDocs | undefined): void =>
    onEdit({ kind: 'repo', path, patch: { docs } })
  return (
    <div className="flex flex-col gap-5">
      {showPersonalDocs ? (
        <div className="flex flex-col gap-1 rounded-lg border border-border px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">
              {t('workflow.setup.docsStep.personal', 'Personal docs')}
            </span>
            <Badge variant="outline">{t('workflow.setup.docsStep.alwaysOn', 'Always on')}</Badge>
            <span className="font-mono text-xs text-muted-foreground">{PERSONAL_DOCS_DIR}/</span>
          </div>
          <p className="text-xs text-muted-foreground">
            {t(
              'workflow.setup.docsStep.personalLead',
              'Stories, analysis, plans, NOW.md and evidence. Kept on this machine, out of the team’s Git.'
            )}
          </p>
        </div>
      ) : null}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">
              {t('workflow.setup.docsStep.team', 'Team knowledge')}
            </span>
            <Badge variant="outline">{t('workflow.setup.docsStep.optional', 'Optional')}</Badge>
          </div>
          <p className="text-xs text-muted-foreground" role="status">
            {summaryText(t, teamDocsCounts(context.draft))}
          </p>
        </div>
        <div
          className={cn(
            'flex flex-col gap-4 rounded-lg border border-border px-4 py-3',
            columns && TWO_COLUMN_CLASS
          )}
        >
          <div className="flex flex-col gap-2">
            {single ? null : (
              <div className="flex min-h-6 items-center justify-between gap-2">
                <span className="text-sm font-semibold">
                  {t('workflow.setup.docsStep.whole', 'Whole workspace (optional)')}
                </span>
                {wholeUndo ? (
                  <BlockUndoButton
                    what={wholeUndoName}
                    onUndo={() => context.undo?.run({ kind: 'docs-whole' }, wholeUndoName)}
                  />
                ) : null}
              </div>
            )}
            <TeamDocsForm
              docs={whole}
              label={t('workflow.setup.docsStep.wholeName', 'whole workspace')}
              context={context}
              errors={teamDocsFieldErrors(context)}
              chooseFolder={picker.choose}
              onChange={(team) =>
                onEdit({ kind: 'team-docs', team, teamSource: teamDocsSourceOf(team) })
              }
            />
          </div>
          {single ? null : (
            <PerRepositoryDocs
              repos={repos}
              context={context}
              chooseFolder={picker.choose}
              onDocs={setRepoDocs}
              columns={columns}
            />
          )}
        </div>
      </div>
      {problems.length > 0 ? (
        <ul className="text-xs text-destructive">
          {problems.map((problem) => (
            <li key={problem.message}>{problem.message}</li>
          ))}
        </ul>
      ) : null}
      {picker.dialog}
    </div>
  )
}

function PerRepositoryDocs({
  repos,
  context,
  chooseFolder,
  onDocs,
  columns
}: {
  columns: boolean
  repos: readonly WorkspaceSetupDraftRepo[]
  context: WorkspaceSetupSectionProps<Docs>['context']
  chooseFolder: (onPick: (path: string) => void) => void
  onDocs: (path: string, docs: WorkspaceTeamDocs | undefined) => void
}): React.JSX.Element {
  const t = useTranslate()
  const idPrefix = useId()
  const undoName = (path: string): string =>
    t('workflow.setup.undo.repoDocs', '{{repo}} knowledge', { repo: path })
  return (
    <div
      className={cn(
        'flex flex-col gap-2 border-t border-border pt-4',
        columns && '@[960px]:border-t-0 @[960px]:border-l @[960px]:pt-0 @[960px]:pl-6'
      )}
    >
      <span className="text-sm font-semibold">
        {t('workflow.setup.docsStep.perRepo', 'Repo knowledge (optional)')}
      </span>
      <p className="text-xs text-muted-foreground">
        {t(
          'workflow.setup.docsStep.perRepoLead',
          'Tick a repository that has its own knowledge. Agents read it only when working in that repository, on top of the team knowledge of the whole workspace.'
        )}
      </p>
      <ul className="divide-y divide-border overflow-hidden rounded-md border border-border">
        {repos.map((repo, index) => {
          const ticked = repo.docs !== undefined
          const checkboxId = `${idPrefix}-${index}`
          return (
            <li key={repo.path}>
              <div className="flex items-center gap-1.5 pr-2 hover:bg-accent/40">
                <label
                  htmlFor={checkboxId}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 px-2.5 py-1.5 text-sm"
                >
                  <Checkbox
                    id={checkboxId}
                    checked={ticked}
                    onCheckedChange={(next) =>
                      onDocs(repo.path, next === true ? BLANK_DOCS : undefined)
                    }
                  />
                  <span className="min-w-0 truncate">{repo.path}</span>
                </label>
                {setupUndoCount(context.undo, context.draft, {
                  kind: 'docs-repo',
                  path: repo.path
                }) > 0 ? (
                  <BlockUndoButton
                    what={undoName(repo.path)}
                    onUndo={() =>
                      context.undo?.run({ kind: 'docs-repo', path: repo.path }, undoName(repo.path))
                    }
                  />
                ) : null}
                <span className="shrink-0 text-xs text-muted-foreground">
                  {repo.roles.join(', ')}
                </span>
              </div>
              {repo.docs ? (
                <div className="px-2.5 pt-1 pb-3 pl-9">
                  <TeamDocsForm
                    docs={repo.docs}
                    label={repo.path}
                    context={context}
                    errors={teamDocsFieldErrors(context, repo.path)}
                    chooseFolder={chooseFolder}
                    urlPlaceholder={`https://github.com/your-org/${repo.path}-docs.git`}
                    onChange={(docs) => onDocs(repo.path, docs)}
                  />
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
