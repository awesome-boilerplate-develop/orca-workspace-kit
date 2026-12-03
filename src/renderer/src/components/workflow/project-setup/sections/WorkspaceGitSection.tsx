import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import { includedDraftRepos } from '../../../../../../shared/workflow/workspace-setup-draft'
import { GITIGNORE_FILE } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import { WarningText } from '../../workspace-kit/WorkspaceKitStatus'
import type { WorkspaceSetupSectionProps } from './setup-section-props'
import { SECTION_PROBLEM_FIELDS, sectionProblems } from './setup-section-props'
import { SetupFilePreview } from './SetupFilePreview'
import { useMissingIgnoredFolders } from './workspace-ignore-rule-folders'

const GIT_INIT_COMMAND = 'git init'

function ProblemList({ messages }: { messages: string[] }): React.JSX.Element | null {
  return messages.length === 0 ? null : (
    <ul className="text-xs text-destructive">
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  )
}

/**
 * 3.4 Workspace Git (multi-repo): a root without Git is always `git init`ed (local, no remote); a Git root shows
 * its branch, remote and which child repos its own rules ignore. Both preview Orca's `.gitignore` block.
 */
export function WorkspaceGitSection({
  value,
  context
}: WorkspaceSetupSectionProps<WorkspaceSetupDraft['workspaceGit']>): React.JSX.Element {
  const t = useTranslate()
  const git = context.facts?.git ?? null
  const problems = sectionProblems(context.problems, SECTION_PROBLEM_FIELDS.workspaceGit).map(
    (p) => p.message
  )
  const gitignore = context.plan?.tasks.find((task) => task.id === 'gitignore') ?? null
  const rootHasGit = git ? git.state === 'root' : value.rootHasGit
  const repos = includedDraftRepos(context.draft)
  const onDisk = repos.filter((repo) => !repo.clone)
  const ignored = onDisk.filter((repo) => repo.ignoredByRoot === true).length
  const clones = repos.length - onDisk.length
  const missingFolders = useMissingIgnoredFolders(
    context.root,
    context.facts?.files[GITIGNORE_FILE]?.text ?? null,
    repos.filter((repo) => repo.clone).map((repo) => repo.path)
  )
  return (
    <div className="flex flex-col gap-4">
      {rootHasGit === false ? (
        <div className="flex flex-col gap-2 rounded-lg border border-border px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{t('workflow.setup.git.always', 'Always')}</Badge>
            <span className="font-mono text-sm">{GIT_INIT_COMMAND}</span>
          </div>
          <p className="text-sm text-muted-foreground">
            {t(
              'workflow.setup.git.initLead',
              'Apply makes the root a local Git repository so Aurox can track the workspace’s own files. It adds no remote and never commits.'
            )}
          </p>
          <WarningText>
            {t(
              'workflow.setup.git.backup',
              'With no remote, this history exists only on this disk. Add a private remote or a backup.'
            )}
          </WarningText>
        </div>
      ) : rootHasGit ? (
        <div className="flex flex-col gap-2 rounded-lg border border-border px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{t('workflow.setup.git.found', 'Git found')}</Badge>
            <span className="font-mono text-xs text-muted-foreground">
              {git?.branch ?? t('workflow.setup.repo.noBranch', 'no branch')}
            </span>
          </div>
          <p className="font-mono text-xs break-all text-muted-foreground">
            {git?.remoteUrl ?? t('workflow.setup.git.noRemote', 'No remote')}
          </p>
          <p className="text-sm">
            {t(
              'workflow.setup.git.ignoredOnDisk',
              '{{ignored}} of {{total}} repositories on disk are already ignored by your own rules; Aurox’s block below adds the rest and the {{clones}} to clone.',
              { ignored, total: onDisk.length, clones }
            )}
          </p>
          {git && !git.remoteUrl ? (
            <WarningText>
              {t(
                'workflow.setup.git.backup',
                'With no remote, this history exists only on this disk. Add a private remote or a backup.'
              )}
            </WarningText>
          ) : null}
        </div>
      ) : null}
      <ProblemList messages={problems} />
      {missingFolders.length > 0 ? (
        <WarningText>
          {t(
            'workflow.setup.git.missingFolders',
            '.gitignore ignores folders that are not in the workspace now: {{folders}}. Aurox leaves your rules as they are.',
            { folders: missingFolders.join(', ') }
          )}
        </WarningText>
      ) : null}
      <SetupFilePreview
        title={GITIGNORE_FILE}
        task={gitignore}
        text={gitignore?.preview ?? null}
        blockOnly
      />
    </div>
  )
}
