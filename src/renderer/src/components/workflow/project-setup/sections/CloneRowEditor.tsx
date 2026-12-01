import type React from 'react'
import { useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { WorkspaceSetupDraftRepo } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { RepoPatch } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { TextField } from './TeamDocsFields'

/**
 * 3.3: a "Will clone" row's folder, URL and branch, edited in place and saved as one member edit (the shared draft
 * checks then report any problem under the row).
 */
export function CloneRowEditor({
  repo,
  onSave,
  onClose
}: {
  repo: WorkspaceSetupDraftRepo & { clone: NonNullable<WorkspaceSetupDraftRepo['clone']> }
  onSave: (patch: RepoPatch) => void
  onClose: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [path, setPath] = useState(repo.path)
  const [url, setUrl] = useState(repo.clone.url)
  const [branch, setBranch] = useState(repo.clone.branch ?? '')
  return (
    <div className="grid gap-3 rounded-md border border-border p-3 @lg:grid-cols-2">
      <TextField
        label={t('workflow.setup.repos.cloneUrl', 'Clone URL')}
        value={url}
        error={undefined}
        mono
        onChange={setUrl}
      />
      <TextField
        label={t('workflow.setup.repos.cloneFolder', 'Folder in the workspace')}
        value={path}
        error={undefined}
        mono
        onChange={setPath}
      />
      <TextField
        label={t('workflow.setup.repos.cloneBranch', 'Branch (optional)')}
        value={branch}
        error={undefined}
        mono
        onChange={setBranch}
      />
      <div className="flex items-end justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>
          {t('workflow.setup.repos.cancelEdit', 'Cancel')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            onSave({
              path: path.trim(),
              clone: { url: url.trim(), branch: branch.trim() === '' ? null : branch.trim() }
            })
            onClose()
          }}
        >
          {t('workflow.setup.repos.saveEdit', 'Save')}
        </Button>
      </div>
    </div>
  )
}
