import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useTranslate } from '@/i18n/use-translate'
import type {
  WorkspaceSettingsBaseline,
  WorkspaceSetupApplyRunState
} from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkflowWorkspaceView } from '../../tab/workflow-workspace-view'
import { dismissWorkspaceSetupApply } from '../engine/workspace-setup-apply-runner'
import { readWorkspaceSettingsSeed } from '../engine/workspace-settings-seed'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'

/**
 * A settings run that ends on screen closes only once the new file is read, so the forms never show the old values;
 * a failed read keeps the finished run on screen with Retry.
 */
export function useSettingsRunDone({
  runState,
  shown,
  key,
  root,
  view,
  onSeedRead
}: {
  runState: WorkspaceSetupApplyRunState | null
  shown: boolean
  key: string
  root: WorkspaceSetupRoot
  view: WorkflowWorkspaceView
  onSeedRead: (seed: WorkspaceSettingsBaseline) => void
}): { failed: boolean; retry: () => void } {
  const t = useTranslate()
  const [read, setRead] = useState({ attempt: 0, failed: false })
  useEffect(() => {
    if (runState !== 'done' || !shown) {
      return
    }
    let live = true
    void readWorkspaceSettingsSeed(root)
      .catch(() => null)
      .then((fresh) => {
        if (!live) {
          return
        }
        if (!fresh) {
          setRead((current) => ({ ...current, failed: true }))
          return
        }
        onSeedRead(fresh)
        setRead((current) => ({ ...current, failed: false }))
        dismissWorkspaceSetupApply(key)
        toast.success(t('workflow.setup.settings.appliedToast', 'Settings applied'), {
          description: t(
            'workflow.setup.settings.appliedDetail',
            'Only the changed settings were written; .workspace/instructions.md was regenerated.'
          )
        })
        view.reload()
      })
    return () => {
      live = false
    }
  }, [runState, shown, key, root, t, view, onSeedRead, read.attempt])
  return {
    failed: read.failed,
    retry: () => setRead((current) => ({ attempt: current.attempt + 1, failed: false }))
  }
}
