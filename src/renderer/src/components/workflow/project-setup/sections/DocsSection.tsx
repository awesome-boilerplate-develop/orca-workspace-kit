import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupTeamDocsSource
} from '../../../../../../shared/workflow/workspace-setup-draft'
import { PERSONAL_DOCS_DIR } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import type { WorkspaceSetupSectionProps } from './setup-section-props'
import { SECTION_PROBLEM_FIELDS, sectionProblems } from './setup-section-props'
import { teamDocsFieldErrors, teamDocsForSource } from './team-docs-fields'
import { LocalFolderField, RepoSourceFields } from './TeamDocsFields'

type Docs = WorkspaceSetupDraft['docs']

/** 3.6 Docs: personal docs always on; team docs Skip (default) or Use from a workspace repo, a clone or a folder. */
export function DocsSection({
  value,
  onEdit,
  context,
  showPersonalDocs = true
}: WorkspaceSetupSectionProps<Docs> & {
  /** False on the settings page, which shows personal docs as its own row (Open in Explorer). */
  showPersonalDocs?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const single = context.draft.kind === 'single-repo'
  const errors = teamDocsFieldErrors(context)
  // Field problems sit under their fields; anything else about docs (a body that cannot render) is listed here.
  const problems = context.showErrors
    ? sectionProblems(context.problems, SECTION_PROBLEM_FIELDS.docs).filter(
        (problem) => !problem.field.startsWith('docs.team.')
      )
    : []
  const using = value.team !== null && value.teamSource !== null
  const setSource = (source: WorkspaceSetupTeamDocsSource): void =>
    onEdit({
      kind: 'team-docs',
      teamSource: source,
      team: teamDocsForSource(source, context.draft)
    })
  const sources: { id: WorkspaceSetupTeamDocsSource; label: string }[] = [
    {
      id: 'workspace-repo',
      label: t('workflow.setup.docsStep.sourceRepo', 'Workspace repository')
    },
    ...(single
      ? []
      : [
          {
            id: 'clone-url' as const,
            label: t('workflow.setup.docsStep.sourceClone', 'Clone from URL')
          }
        ]),
    { id: 'local-folder', label: t('workflow.setup.docsStep.sourceFolder', 'Local folder') }
  ]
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
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium">
            {t('workflow.setup.docsStep.team', 'Team docs')}
          </span>
          <ToggleGroup
            type="single"
            variant="segmented"
            size="sm"
            spacing={1}
            aria-label={t('workflow.setup.docsStep.team', 'Team docs')}
            value={using ? 'use' : 'skip'}
            onValueChange={(next) => {
              if (next === 'skip') {
                onEdit({ kind: 'team-docs', team: null, teamSource: null })
              } else if (next === 'use' && !using) {
                setSource('workspace-repo')
              }
            }}
          >
            <ToggleGroupItem value="skip">
              {t('workflow.setup.docsStep.skip', 'Skip')}
            </ToggleGroupItem>
            <ToggleGroupItem value="use">
              {t('workflow.setup.docsStep.use', 'Use team docs')}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        {!using ? (
          <p className="text-xs text-muted-foreground">
            {t(
              'workflow.setup.docsStep.skipped',
              'Agents read only personal docs. Team docs are read-only and can be added later.'
            )}
          </p>
        ) : (
          <>
            <ToggleGroup
              type="single"
              variant="chip"
              size="xs"
              spacing={1}
              className="flex-wrap justify-start"
              aria-label={t('workflow.setup.docsStep.source', 'Where the team docs are')}
              value={value.teamSource ?? ''}
              onValueChange={(next) => {
                const source = sources.find((entry) => entry.id === next)
                if (source && source.id !== value.teamSource) {
                  setSource(source.id)
                }
              }}
            >
              {sources.map((source) => (
                <ToggleGroupItem key={source.id} value={source.id}>
                  {source.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {value.team && 'repo' in value.team ? (
              <RepoSourceFields
                team={value.team}
                docs={value}
                context={context}
                errors={errors}
                onTeam={(team) => onEdit({ kind: 'team-docs', team, teamSource: value.teamSource })}
              />
            ) : value.team ? (
              <LocalFolderField
                team={value.team}
                context={context}
                errors={errors}
                onTeam={(team) => onEdit({ kind: 'team-docs', team, teamSource: value.teamSource })}
              />
            ) : null}
          </>
        )}
      </div>
      {problems.length > 0 ? (
        <ul className="text-xs text-destructive">
          {problems.map((problem) => (
            <li key={problem.message}>{problem.message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
