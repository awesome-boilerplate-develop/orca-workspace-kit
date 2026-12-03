import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { isDeepEqual } from '../../../../../../shared/workflow/canonical-deep-equal'
import {
  settingsUndoChanges,
  type SettingsUndoScope
} from '../../../../../../shared/workflow/workspace-settings-undo'
import {
  dropIfUnchanged,
  restoreWorkspaceSettings,
  generations,
  type WorkspaceSettingsDiscard
} from './workspace-settings-session'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import { selectWorkspaceSetupSession } from './workspace-setup-start'

const store = useAppStore.getState

export type WorkspaceSettingsUndo = WorkspaceSettingsDiscard & {
  count: number
  after: WorkspaceSetupDraft
}

/**
 * Update mode: one step or Docs block goes back to the saved values, through the member-edit model so a later chat plan
 * keeps it. Works on the settings page and on the wizard's update run (both hold the saved draft as their baseline).
 * `session` in the result is the one before, for {@link redoWorkspaceSettingsUndo}.
 */
export function undoWorkspaceSettingsScope(
  workspaceKey: string,
  scope: SettingsUndoScope
): WorkspaceSettingsUndo | null {
  const session = selectWorkspaceSetupSession(workspaceKey)
  const saved = session?.settingsBaseline?.draft
  if (!session || !saved || session.apply) {
    return null
  }
  const count = settingsUndoChanges(saved, session.draft, scope).length
  if (count === 0) {
    return null
  }
  store().editWorkspaceSetupDraft(workspaceKey, { kind: 'restore-saved', scope, saved })
  const after = selectWorkspaceSetupSession(workspaceKey)?.draft
  if (!after) {
    return null
  }
  dropIfUnchanged(workspaceKey)
  return { session, generation: generations.get(workspaceKey) ?? 0, count, after }
}

/** Redo of {@link undoWorkspaceSettingsScope}, only while the draft is still the one the undo left. */
export async function redoWorkspaceSettingsUndo(
  workspaceKey: string,
  undone: WorkspaceSettingsUndo
): Promise<boolean> {
  const current = selectWorkspaceSetupSession(workspaceKey)
  if (!current) {
    return restoreWorkspaceSettings(workspaceKey, undone)
  }
  if (
    current.setupId !== undone.session.setupId ||
    current.apply ||
    !isDeepEqual(current.draft, undone.after)
  ) {
    return false
  }
  store().updateWorkspaceSetupDraft(workspaceKey, () => undone.session.draft)
  return true
}

/**
 * Update mode: undoes `scope` at once and says so with a Redo, the way Discard does. `what` names it in the toast.
 * Returns whether anything was undone.
 */
export function undoSetupScope(
  workspaceKey: string,
  scope: SettingsUndoScope,
  what: string
): boolean {
  const undone = undoWorkspaceSettingsScope(workspaceKey, scope)
  if (!undone) {
    return false
  }
  toast(
    translate('workflow.setup.undo.done', '{{what}}: {{count}} changes undone', {
      what,
      count: undone.count,
      defaultValue_one: '{{what}}: {{count}} change undone'
    }),
    {
      action: {
        label: translate('workflow.setup.undo.redo', 'Redo'),
        onClick: () =>
          void redoWorkspaceSettingsUndo(workspaceKey, undone).then((redone) => {
            if (!redone) {
              toast.info(
                translate(
                  'workflow.setup.undo.redoGone',
                  'Redo is no longer available: the settings changed since.'
                )
              )
            }
          })
      }
    }
  )
  return true
}
