import type React from 'react'
import { useCallback, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { RemoteFolderPickerDialog } from '../../workspace-tabs/RemoteFolderPickerDialog'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'

/**
 * Choose folder… on the Docs step: this computer's folder dialog opened at the workspace root, or the paired
 * server's folder browser when the root lives there. `dialog` is the remote browser to render once; `choose`
 * resolves the picked absolute path through `onPick`.
 */
export function useDocsFolderPicker(root: WorkspaceSetupRoot): {
  choose: (onPick: (path: string) => void) => void
  dialog: React.JSX.Element
} {
  const t = useTranslate()
  const [remote, setRemote] = useState<{ onPick: (path: string) => void } | null>(null)
  const { runtimeEnvironmentId, rootPath } = root
  const choose = useCallback(
    (onPick: (path: string) => void) => {
      if (runtimeEnvironmentId) {
        setRemote({ onPick })
        return
      }
      void window.api.shell.pickDirectory({ defaultPath: rootPath }).then((picked) => {
        if (picked) {
          onPick(picked)
        }
      })
    },
    [runtimeEnvironmentId, rootPath]
  )
  return {
    choose,
    dialog: (
      <RemoteFolderPickerDialog
        runtimeEnvironmentId={remote ? runtimeEnvironmentId : null}
        title={t('workflow.setup.docsStep.pickTitle', 'Choose the knowledge folder')}
        description={t(
          'workflow.setup.docsStep.pickDescription',
          'Choose the team knowledge folder on the server.'
        )}
        initialPath={rootPath}
        onClose={() => setRemote(null)}
        onSelect={(path) => {
          remote?.onPick(path)
          setRemote(null)
        }}
      />
    )
  }
}
