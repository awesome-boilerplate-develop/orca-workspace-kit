import type React from 'react'
import { useId, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import { includedDraftRepos } from '../../../../../../shared/workflow/workspace-setup-draft'
import { cloneFolderName } from '../../../../../../shared/workflow/workspace-setup-clone-paste'
import type { WorkspaceTeamDocs } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import { WORKSPACE_ROOT_REPO_PATH } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import { WarningText } from '../../workspace-kit/WorkspaceKitStatus'
import { workspaceRelativeSetupPath } from '../engine/workspace-setup-root'
import type { WorkspaceSetupSectionContext } from './setup-section-props'
import { isAbsoluteFolderInput, type TeamDocsFieldErrors } from './team-docs-fields'

type Docs = WorkspaceSetupDraft['docs']
type RepoTeamDocs = Extract<WorkspaceTeamDocs, { repo: string }>

const TEAM_DOCS_URL_PLACEHOLDER = 'https://github.com/org/team-docs.git'
const DOCS_FOLDER_PLACEHOLDER = 'docs'

export function TextField({
  label,
  value,
  error,
  hint,
  placeholder,
  mono,
  onChange
}: {
  label: string
  value: string
  error: string | undefined
  hint?: string
  placeholder?: string
  mono?: boolean
  onChange: (value: string) => void
}): React.JSX.Element {
  const id = useId()
  const errorId = useId()
  const hintId = useId()
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ')
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        autoComplete="off"
        variant={mono ? 'code' : 'default'}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** Empty optional fields are left out of the file. */
function optional(value: string): string | undefined {
  return value.trim() === '' ? undefined : value.trim()
}

export function RepoSourceFields({
  team,
  docs,
  context,
  errors,
  onTeam
}: {
  team: RepoTeamDocs
  docs: Docs
  context: WorkspaceSetupSectionContext
  errors: TeamDocsFieldErrors
  onTeam: (team: RepoTeamDocs) => void
}): React.JSX.Element {
  const t = useTranslate()
  const repoId = useId()
  const repoErrorId = useId()
  const cloned = docs.teamSource === 'clone-url'
  const single = context.draft.kind === 'single-repo'
  const repos = includedDraftRepos(context.draft)
  const row = repos.find((repo) => repo.path === team.repo)
  const currentBranch = single ? (context.facts?.git.branch ?? null) : (row?.branch ?? null)
  return (
    <div className="grid gap-3 @lg:grid-cols-2">
      {cloned ? (
        <>
          <TextField
            label={t('workflow.setup.docsStep.cloneUrl', 'Clone URL')}
            value={team.url ?? ''}
            error={errors.url}
            mono
            placeholder={TEAM_DOCS_URL_PLACEHOLDER}
            onChange={(url) =>
              onTeam({
                ...team,
                url,
                // The folder follows the URL until the member names it.
                repo:
                  team.repo === '' || team.repo === cloneFolderName(team.url ?? '')
                    ? (cloneFolderName(url) ?? team.repo)
                    : team.repo
              })
            }
          />
          <TextField
            label={t('workflow.setup.docsStep.cloneFolder', 'Folder in the workspace')}
            value={team.repo}
            error={errors.repo}
            mono
            onChange={(repo) => onTeam({ ...team, repo })}
          />
        </>
      ) : single ? null : (
        <div className="flex min-w-0 flex-col gap-1.5">
          <Label htmlFor={repoId}>{t('workflow.setup.docsStep.repo', 'Repository')}</Label>
          <Select value={team.repo} onValueChange={(repo) => onTeam({ ...team, repo })}>
            <SelectTrigger
              id={repoId}
              size="sm"
              aria-invalid={errors.repo ? true : undefined}
              aria-describedby={errors.repo ? repoErrorId : undefined}
            >
              <SelectValue
                placeholder={t('workflow.setup.docsStep.chooseRepo', 'Choose a repository')}
              />
            </SelectTrigger>
            <SelectContent>
              {repos.map((repo) => (
                <SelectItem key={repo.path} value={repo.path}>
                  {repo.path}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.repo ? (
            <p id={repoErrorId} className="text-xs text-destructive">
              {errors.repo}
            </p>
          ) : null}
        </div>
      )}
      <TextField
        label={t('workflow.setup.docsStep.branch', 'Branch (optional)')}
        value={team.branch ?? ''}
        error={errors.branch}
        mono
        onChange={(branch) => onTeam({ ...team, branch: optional(branch) })}
      />
      <TextField
        label={t('workflow.setup.docsStep.path', 'Folder inside the repository (optional)')}
        value={team.path ?? ''}
        error={errors.path}
        mono
        placeholder={DOCS_FOLDER_PLACEHOLDER}
        onChange={(path) => onTeam({ ...team, path: optional(path) })}
      />
      {team.branch && !cloned ? (
        <div className="@lg:col-span-2">
          <WarningText>
            {currentBranch && currentBranch !== team.branch
              ? t(
                  'workflow.setup.docsStep.branchDiffers',
                  '{{repo}} is on {{current}}. Aurox does not switch branches; agents read what is checked out.',
                  {
                    repo: team.repo === WORKSPACE_ROOT_REPO_PATH ? context.root.name : team.repo,
                    current: currentBranch
                  }
                )
              : t(
                  'workflow.setup.docsStep.branchNote',
                  'Aurox does not check out this branch; agents read what is checked out.'
                )}
          </WarningText>
        </div>
      ) : null}
    </div>
  )
}

/** 3.6 local folder: a path inside the root is stored relative; any other absolute path is `externalFolder`. */
export function LocalFolderField({
  team,
  context,
  errors,
  onTeam
}: {
  team: Exclude<WorkspaceTeamDocs, RepoTeamDocs>
  context: WorkspaceSetupSectionContext
  errors: TeamDocsFieldErrors
  onTeam: (team: WorkspaceTeamDocs) => void
}): React.JSX.Element {
  const t = useTranslate()
  const stored = 'folder' in team ? team.folder : team.externalFolder
  // What the member typed, kept while the stored value is the one it produced; any other value (5C Discard, a
  // replaced draft) shows as it is.
  const [edit, setEdit] = useState<{ text: string; stored: string } | null>(null)
  const text = edit && edit.stored === stored ? edit.text : stored
  return (
    <div className="flex flex-col gap-2">
      <TextField
        label={t('workflow.setup.docsStep.folder', 'Docs folder')}
        value={text}
        error={errors.folder}
        mono
        hint={t(
          'workflow.setup.docsStep.folderHint',
          'A folder inside the workspace, or an absolute path to one outside it.'
        )}
        onChange={(value) => {
          const input = value.trim()
          const inside = isAbsoluteFolderInput(input)
            ? workspaceRelativeSetupPath(context.root, input)
            : null
          const next: WorkspaceTeamDocs = !isAbsoluteFolderInput(input)
            ? { folder: input }
            : inside && inside !== WORKSPACE_ROOT_REPO_PATH
              ? { folder: inside }
              : { externalFolder: input }
          setEdit({ text: value, stored: 'folder' in next ? next.folder : next.externalFolder })
          onTeam(next)
        }}
      />
      {'externalFolder' in team ? (
        <WarningText>
          {t(
            'workflow.setup.docsStep.external',
            'This folder is outside the workspace. Agents may need permission to read it.'
          )}
        </WarningText>
      ) : null}
    </div>
  )
}
