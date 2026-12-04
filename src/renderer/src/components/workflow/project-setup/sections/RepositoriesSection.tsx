import type { WorkspaceScanReport } from '../../../../../../shared/workflow/workspace-setup-scan-report'
import { ScanReportNotice } from '../wizard/ScanReportNotice'
import type React from 'react'
import { useId, useState } from 'react'
import { Loader2, RefreshCw, Trash2 } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupDraftRepo
} from '../../../../../../shared/workflow/workspace-setup-draft'
import { workspaceRoleCatalog } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupSectionProps } from './setup-section-props'
import { SECTION_PROBLEM_FIELDS, sectionProblems } from './setup-section-props'
import { RepoRoleChips } from './RepoRoleChips'
import { CloneRowEditor } from './CloneRowEditor'
import { pastedCloneEdits } from '../../../../../../shared/workflow/workspace-setup-clone-paste'
import type { RepoPatch } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { useRepoRoleHints, type RepoRoleHint } from './workspace-repo-role-hints'

const CLONE_URL_PLACEHOLDER = 'https://github.com/org/repo.git  main'

function RepoStatusBadge({
  repo,
  hint
}: {
  repo: WorkspaceSetupDraftRepo
  hint: RepoRoleHint | null | undefined
}): React.JSX.Element {
  const t = useTranslate()
  if (!repo.included) {
    return <Badge variant="outline">{t('workflow.setup.repos.leftOut', 'Left out')}</Badge>
  }
  const fromChat =
    repo.source === 'chat' ? (
      <Badge variant="secondary" data-setup-from-chat>
        {t('workflow.setup.repos.fromChat', 'From chat')}
      </Badge>
    ) : null
  if (repo.clone) {
    return (
      <>
        {fromChat}
        <Badge variant="secondary">{t('workflow.setup.repos.willClone', 'Will clone')}</Badge>
      </>
    )
  }
  if (fromChat) {
    return fromChat
  }
  return hint && repo.roles.includes(hint.role) ? (
    <Badge variant="outline">{t('workflow.setup.repos.ruleMatch', 'Rule match')}</Badge>
  ) : (
    <Badge variant="warning">{t('workflow.setup.repos.review', 'Review')}</Badge>
  )
}

function RepoRow({
  repo,
  hint,
  catalog,
  problems,
  admission,
  onPatch,
  onRemove
}: {
  repo: WorkspaceSetupDraftRepo
  hint: RepoRoleHint | null | undefined
  catalog: readonly string[]
  problems: readonly string[]
  /** The host's answer for this clone's destination (an occupied folder), from the plan. */
  admission: string | null
  onPatch: (patch: RepoPatch) => void
  onRemove: (() => void) | null
}): React.JSX.Element {
  const t = useTranslate()
  const errorId = useId()
  const includeId = useId()
  const [editing, setEditing] = useState(false)
  const invalid = problems.length > 0
  const detail = repo.clone
    ? `${repo.clone.url}${repo.clone.branch ? ` · ${repo.clone.branch}` : ''}`
    : hint
      ? t('workflow.setup.repos.hint', '{{file}} suggests {{role}}', hint)
      : t('workflow.setup.repos.noHint', 'Found on disk; no signature file suggests a role.')
  return (
    <li data-setup-repo={repo.path} className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1">
          <div className="font-mono text-sm wrap-anywhere">{repo.path}</div>
          <div className="text-xs wrap-anywhere text-muted-foreground">{detail}</div>
        </div>
        <RepoStatusBadge repo={repo} hint={hint} />
        {repo.clone && !editing ? (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            aria-label={t('workflow.setup.repos.editNamed', 'Edit {{repo}}', { repo: repo.path })}
            onClick={() => setEditing(true)}
          >
            {t('workflow.setup.repos.edit', 'Edit')}
          </Button>
        ) : null}
        {onRemove ? (
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            aria-label={t('workflow.setup.repos.remove', 'Remove {{repo}}', { repo: repo.path })}
            onClick={onRemove}
          >
            <Trash2 aria-hidden />
          </Button>
        ) : (
          <div className="flex items-center gap-1.5">
            <Switch
              id={includeId}
              size="compact"
              checked={repo.included}
              onCheckedChange={(included) => onPatch({ included })}
            />
            <Label htmlFor={includeId} variant="settings">
              {t('workflow.setup.repos.include', 'Include')}
            </Label>
          </div>
        )}
      </div>
      {editing && repo.clone ? (
        <CloneRowEditor
          repo={{ ...repo, clone: repo.clone }}
          onSave={onPatch}
          onClose={() => setEditing(false)}
        />
      ) : null}
      {admission ? <p className="text-xs text-status-warning-text">{admission}</p> : null}
      {repo.included ? (
        <div className="flex flex-wrap items-center gap-2">
          <RepoRoleChips
            repoLabel={repo.path}
            roles={repo.roles}
            catalog={catalog}
            invalidMessageId={invalid ? errorId : undefined}
            onChange={(roles) => onPatch({ roles })}
          />
          {hint && !repo.clone && !repo.roles.includes(hint.role) ? (
            <Button
              type="button"
              size="xs"
              variant="link"
              onClick={() => onPatch({ roles: [...repo.roles, hint.role] })}
            >
              {t('workflow.setup.repos.useHint', 'Add {{role}}', { role: hint.role })}
            </Button>
          ) : null}
        </div>
      ) : null}
      {invalid ? (
        <ul id={errorId} className="text-xs text-destructive">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      ) : null}
    </li>
  )
}

type RepositoriesValue = Pick<WorkspaceSetupDraft, 'repos' | 'pendingCloneUrls'>

/**
 * 3.3 Repositories (multi-repo): every repo found or planned, its roles and status, rows added by pasting clone URLs
 * (the pasted text is part of the draft, so it survives Finish later), and Rescan. Problems show under what they name.
 */
export function RepositoriesSection({
  value,
  onEdit,
  context,
  onRescan,
  onChooseFolder = null,
  onKeepCap = null
}: WorkspaceSetupSectionProps<RepositoriesValue> & {
  /** Rescan the folder; resolves with what the scan could not read (null when it read everything). */
  onRescan: (() => Promise<WorkspaceScanReport | null>) | null
  /** Over the repository cap: the wizard can close this workspace and pick another folder; settings cannot. */
  onChooseFolder?: (() => void) | null
  onKeepCap?: (() => void) | null
}): React.JSX.Element {
  const t = useTranslate()
  const pasteId = useId()
  const pasteErrorId = useId()
  const [addTried, setAddTried] = useState(false)
  const [rescanning, setRescanning] = useState(false)
  const [rescanReport, setRescanReport] = useState<WorkspaceScanReport | null>(null)
  const [rescanCount, setRescanCount] = useState(0)
  const [capKept, setCapKept] = useState(false)
  const repos = value.repos
  const hints = useRepoRoleHints(
    context.root,
    repos.filter((repo) => !repo.clone).map((repo) => repo.path)
  )
  const shown = context.showErrors
    ? sectionProblems(context.problems, SECTION_PROBLEM_FIELDS.repositories)
    : []
  const rowProblems = (path: string): string[] =>
    shown.filter((problem) => problem.field === `repos.${path}`).map((p) => p.message)
  const general = shown.filter((problem) => problem.field === 'repos')
  const pasteErrors =
    context.showErrors || addTried
      ? context.problems.filter((problem) => problem.field === 'repos.paste').map((p) => p.message)
      : []
  const rescan = (): Promise<void> => {
    if (!onRescan) {
      return Promise.resolve()
    }
    setRescanning(true)
    return onRescan()
      .then(setRescanReport)
      .finally(() => {
        setRescanCount((count) => count + 1)
        setRescanning(false)
      })
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">
          {t(
            'workflow.setup.repos.lead',
            'Roles tell agents where to change code, run checks or only read. A repository can hold several roles. Saved to .workspace/instructions.md.'
          )}
        </p>
        {onRescan ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={rescanning}
            onClick={() => void rescan()}
          >
            {rescanning ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <RefreshCw aria-hidden />
            )}
            {t('workflow.setup.rescan', 'Rescan')}
          </Button>
        ) : null}
      </div>
      {rescanReport && !(rescanReport.kind === 'too-many' && capKept) ? (
        <ScanReportNotice
          key={rescanCount}
          report={rescanReport}
          onChooseFolder={onChooseFolder}
          onKeep={() => {
            setCapKept(true)
            onKeepCap?.()
          }}
        />
      ) : null}
      {repos.length === 0 ? (
        <p
          className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground"
          data-setup-repos-empty
        >
          {t(
            'workflow.setup.repos.empty',
            'No repositories yet. Paste clone URLs below, or Rescan the folder.'
          )}
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {repos.map((repo) => (
            <RepoRow
              key={repo.path}
              repo={repo}
              hint={hints[repo.path]}
              catalog={workspaceRoleCatalog(context.draft)}
              problems={rowProblems(repo.path)}
              admission={
                context.plan?.tasks.find((task) => task.id === `clone:${repo.path}`)?.error ?? null
              }
              onPatch={(patch) => onEdit({ kind: 'repo', path: repo.path, patch })}
              onRemove={
                repo.source === 'scan'
                  ? null
                  : () => onEdit({ kind: 'remove-repo', path: repo.path })
              }
            />
          ))}
        </ul>
      )}
      {general.length > 0 ? (
        <ul className="text-xs text-destructive">
          {general.map((problem) => (
            <li key={problem.message}>{problem.message}</li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={pasteId}>{t('workflow.setup.repos.pasteLabel', 'Add by clone URL')}</Label>
        <Textarea
          id={pasteId}
          rows={2}
          variant="code"
          placeholder={CLONE_URL_PLACEHOLDER}
          aria-invalid={pasteErrors.length > 0 || undefined}
          aria-describedby={pasteErrors.length > 0 ? pasteErrorId : undefined}
          value={value.pendingCloneUrls}
          onChange={(event) => {
            setAddTried(false)
            onEdit({ kind: 'pending-clone-urls', text: event.target.value })
          }}
        />
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 text-xs text-muted-foreground">
            {t(
              'workflow.setup.repos.pasteHint',
              'One URL per line, optionally followed by a branch. Apply clones each into a folder named after it. Continue adds them too.'
            )}
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={value.pendingCloneUrls.trim() === ''}
            onClick={() => {
              setAddTried(true)
              for (const edit of pastedCloneEdits(value)) {
                onEdit(edit)
              }
            }}
          >
            {t('workflow.setup.repos.add', 'Add')}
          </Button>
        </div>
        {pasteErrors.length > 0 ? (
          <ul id={pasteErrorId} className="text-xs text-destructive">
            {pasteErrors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  )
}
