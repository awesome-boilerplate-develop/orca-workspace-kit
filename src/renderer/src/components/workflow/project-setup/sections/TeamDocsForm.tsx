import type React from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { cn } from '@/lib/class-names'
import { isDeepEqual } from '../../../../../../shared/workflow/canonical-deep-equal'
import { includedDraftRepos } from '../../../../../../shared/workflow/workspace-setup-draft'
import {
  emptyTeamDocsForMode,
  findRepoByRemoteUrl,
  teamDocsFormMode,
  teamDocsRepoCandidates,
  teamDocsUrlText,
  type TeamDocsFormMode
} from '../../../../../../shared/workflow/workspace-setup-team-docs-source'
import type { WorkspaceTeamDocs } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import { WORKSPACE_ROOT_REPO_PATH } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import { WarningText } from '../../workspace-kit/WorkspaceKitStatus'
import { workspaceRelativeSetupPath } from '../engine/workspace-setup-root'
import type { WorkspaceSetupSectionContext } from './setup-section-props'
import { isAbsoluteFolderInput, type TeamDocsFieldErrors } from './team-docs-fields'
import { TextField } from './TeamDocsFields'
import { useTeamDocsUrlEdit } from './team-docs-browse-link'

type RepoTeamDocs = Extract<WorkspaceTeamDocs, { repo: string }>

const URL_PLACEHOLDER = 'https://github.com/your-org/team-docs.git'
const DOCS_FOLDER_PLACEHOLDER = 'docs'
const BRANCH_PLACEHOLDER = 'main'

/** Empty optional fields are left out of the file. */
function optional(value: string): string | undefined {
  return value.trim() === '' ? undefined : value.trim()
}

/** The docs folder a path names: relative when inside the root, else an absolute `externalFolder`. */
function folderDocsFor(
  input: string,
  context: Pick<WorkspaceSetupSectionContext, 'root'>
): FolderTeamDocs {
  const text = input.trim()
  if (!isAbsoluteFolderInput(text)) {
    return { folder: text }
  }
  const inside = workspaceRelativeSetupPath(context.root, text)
  return inside && inside !== WORKSPACE_ROOT_REPO_PATH
    ? { folder: inside }
    : { externalFolder: text }
}

type FolderTeamDocs = Exclude<WorkspaceTeamDocs, RepoTeamDocs>

const folderOf = (docs: FolderTeamDocs): string =>
  'folder' in docs ? docs.folder : docs.externalFolder

const MODES: readonly TeamDocsFormMode[] = ['url', 'folder']

/**
 * 3.6: one place to enter team docs, whole workspace or one repository. A radio picks Repository URL or Local folder;
 * a blank form is no docs at all.
 */
export function TeamDocsForm({
  docs,
  onChange,
  context,
  errors,
  label,
  urlPlaceholder = URL_PLACEHOLDER,
  chooseFolder
}: {
  docs: WorkspaceTeamDocs
  onChange: (docs: WorkspaceTeamDocs) => void
  context: WorkspaceSetupSectionContext
  errors: TeamDocsFieldErrors
  /** Names the radio group for screen readers: "Whole workspace" or the repository. */
  label: string
  urlPlaceholder?: string
  chooseFolder: (onPick: (path: string) => void) => void
}): React.JSX.Element {
  const t = useTranslate()
  const groupId = useId()
  const mode = teamDocsFormMode(docs)
  // What each radio held, so switching back restores it; only the selected one is saved.
  const [stash, setStash] = useState<Partial<Record<TeamDocsFormMode, WorkspaceTeamDocs>>>({})
  // Docs this form did not just emit (an Undo, a reload) end the stash: it must not bring back undone text.
  const emitted = useRef(docs)
  useEffect(() => {
    if (!isDeepEqual(emitted.current, docs)) {
      emitted.current = docs
      setStash({})
    }
  }, [docs])
  const emit = (next: WorkspaceTeamDocs): void => {
    emitted.current = next
    onChange(next)
  }
  const modeLabels: Record<TeamDocsFormMode, string> = {
    url: t('workflow.setup.docsStep.modeUrl', 'Repository URL'),
    folder: t('workflow.setup.docsStep.modeFolder', 'Local folder')
  }
  return (
    <div className="flex flex-col gap-3">
      <RadioGroup
        layout="inline"
        aria-label={t('workflow.setup.docsStep.whereDocs', 'Where these docs are: {{what}}', {
          what: label
        })}
        value={mode}
        onValueChange={(next) => {
          if (next !== mode && (next === 'url' || next === 'folder')) {
            setStash((held) => ({ ...held, [mode]: docs }))
            emit(stash[next] ?? emptyTeamDocsForMode(next))
          }
        }}
      >
        {MODES.map((option) => (
          <label
            key={option}
            htmlFor={`${groupId}-${option}`}
            className={cn(
              'flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1 text-xs transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
              option === mode
                ? 'border-foreground font-medium text-foreground'
                : 'border-border text-muted-foreground hover:bg-accent/50'
            )}
          >
            <RadioGroupItem id={`${groupId}-${option}`} value={option} />
            {modeLabels[option]}
          </label>
        ))}
      </RadioGroup>
      {'repo' in docs ? (
        <RepositoryUrlFields
          docs={docs}
          onChange={emit}
          context={context}
          errors={errors}
          urlPlaceholder={urlPlaceholder}
        />
      ) : (
        <LocalFolderFields
          docs={docs}
          onChange={emit}
          context={context}
          errors={errors}
          chooseFolder={chooseFolder}
        />
      )}
    </div>
  )
}

function RepositoryUrlFields({
  docs,
  onChange,
  context,
  errors,
  urlPlaceholder
}: {
  docs: RepoTeamDocs
  onChange: (docs: WorkspaceTeamDocs) => void
  context: WorkspaceSetupSectionContext
  errors: TeamDocsFieldErrors
  urlPlaceholder: string
}): React.JSX.Element {
  const t = useTranslate()
  const single = context.draft.kind === 'single-repo'
  const candidates = teamDocsRepoCandidates(context.draft, context.facts?.git.remoteUrl ?? null)
  const editUrl = useTeamDocsUrlEdit(docs, onChange, context.root, candidates)
  const typed = docs.url?.trim() ?? ''
  const listed = candidates.find((candidate) => candidate.path === docs.repo)
  // A legacy entry names its repo without a URL; a URL whose repo has no known origin still means that repo.
  const matched = typed
    ? (findRepoByRemoteUrl(typed, candidates) ??
      (listed && listed.remoteUrl === null ? docs.repo : null))
    : docs.repo !== '' && listed
      ? docs.repo
      : null
  const cloning = typed !== '' && matched === null
  const rows = includedDraftRepos(context.draft)
  const currentBranch =
    matched === WORKSPACE_ROOT_REPO_PATH
      ? (context.facts?.git.branch ?? null)
      : (rows.find((row) => row.path === matched)?.branch ?? null)
  return (
    <div className="grid gap-3 @lg:grid-cols-2">
      <div className="@lg:col-span-2">
        <TextField
          label={t('workflow.setup.docsStep.modeUrl', 'Repository URL')}
          value={teamDocsUrlText(docs, candidates)}
          error={errors.url}
          mono
          placeholder={urlPlaceholder}
          onChange={editUrl.onChange}
          onBlur={editUrl.onBlur}
        />
      </div>
      {matched !== null || cloning ? (
        <div className="flex flex-col gap-1 @lg:col-span-2">
          {matched !== null ? (
            <p className="flex items-start gap-1.5 text-xs text-status-success" role="status">
              <Check className="mt-px size-3.5 shrink-0" aria-hidden />
              <span className="min-w-0 break-words">
                {matched === WORKSPACE_ROOT_REPO_PATH
                  ? t(
                      'workflow.setup.docsStep.inThisRepo',
                      'Already in this workspace: this repository. Nothing to clone.'
                    )
                  : t(
                      'workflow.setup.docsStep.inWorkspace',
                      'Already in this workspace: {{repo}}. Nothing to clone.',
                      { repo: matched }
                    )}
              </span>
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              {single
                ? t(
                    'workflow.setup.docsStep.cloneHintSingle',
                    'Cloned on Apply into the folder below. Aurox lists it in .git/info/exclude, so this repository’s Git never sees it.'
                  )
                : t(
                    'workflow.setup.docsStep.cloneHintMulti',
                    'Cloned on Apply into the folder below. Aurox adds it to this workspace’s repositories and to its block in .gitignore.'
                  )}
            </p>
          )}
          {matched !== null && docs.branch ? (
            currentBranch && currentBranch !== docs.branch ? (
              <WarningText>
                {t(
                  'workflow.setup.docsStep.branchDiffers',
                  '{{repo}} is on {{current}}. Aurox does not switch branches; agents read what is checked out.',
                  {
                    repo: matched === WORKSPACE_ROOT_REPO_PATH ? context.root.name : matched,
                    current: currentBranch
                  }
                )}
              </WarningText>
            ) : currentBranch === null ? (
              <WarningText>
                {t(
                  'workflow.setup.docsStep.branchNote',
                  'Aurox does not check out this branch; agents read what is checked out.'
                )}
              </WarningText>
            ) : null
          ) : null}
        </div>
      ) : null}
      {cloning ? (
        <TextField
          label={t('workflow.setup.docsStep.cloneInto', 'Clone into')}
          value={docs.repo}
          error={errors.repo}
          mono
          onChange={(repo) => onChange({ ...docs, repo })}
        />
      ) : null}
      <TextField
        label={t('workflow.setup.docsStep.branch', 'Branch (optional)')}
        value={docs.branch ?? ''}
        error={errors.branch}
        mono
        placeholder={BRANCH_PLACEHOLDER}
        onChange={(branch) => onChange({ ...docs, branch: optional(branch) })}
      />
      <div className={cloning ? '@lg:col-span-2' : undefined}>
        <TextField
          label={t('workflow.setup.docsStep.path', 'Folder inside the repository (optional)')}
          value={docs.path ?? ''}
          error={errors.path}
          mono
          placeholder={DOCS_FOLDER_PLACEHOLDER}
          onChange={(path) => onChange({ ...docs, path: optional(path) })}
        />
      </div>
    </div>
  )
}

/** 3.6 local folder: a path inside the root is stored relative; any other absolute path is `externalFolder`. */
function LocalFolderFields({
  docs,
  onChange,
  context,
  errors,
  chooseFolder
}: {
  docs: FolderTeamDocs
  onChange: (docs: WorkspaceTeamDocs) => void
  context: WorkspaceSetupSectionContext
  errors: TeamDocsFieldErrors
  chooseFolder: (onPick: (path: string) => void) => void
}): React.JSX.Element {
  const t = useTranslate()
  const stored = folderOf(docs)
  // What the member typed, kept while the stored value is the one it produced; any other value (5C Discard, a
  // replaced draft) shows as it is.
  const [edit, setEdit] = useState<{ text: string; stored: string } | null>(null)
  const text = edit && edit.stored === stored ? edit.text : stored
  const set = (value: string): void => {
    const next = folderDocsFor(value, context)
    setEdit({ text: value, stored: folderOf(next) })
    onChange(next)
  }
  return (
    <div className="flex flex-col gap-2">
      <TextField
        label={t('workflow.setup.docsStep.folder', 'Docs folder')}
        value={text}
        error={errors.folder}
        mono
        placeholder={DOCS_FOLDER_PLACEHOLDER}
        hint={t(
          'workflow.setup.docsStep.folderHint',
          'Type a path, or choose a folder. A folder inside the workspace is saved relative to it.'
        )}
        action={
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="shrink-0"
            onClick={() => chooseFolder((picked) => set(picked))}
          >
            {t('workflow.setup.docsStep.chooseFolder', 'Choose folder…')}
          </Button>
        }
        onChange={set}
      />
      {'externalFolder' in docs ? (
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
