import type { WorkspaceSessionState } from '../../../../../../shared/workspace-session/workspace-session-state-types'
import type { OpenFile } from '../types/open-file'
import { translate } from '@/i18n/i18n'

/** Workflow tabs have no file on disk, so each saved tab rebuilds its own view; tab order and selection stay the tab model's. */
export function hydratedWorkflowFiles(
  session: Pick<WorkspaceSessionState, 'unifiedTabs'>,
  validWorktreeIds: ReadonlySet<string>,
  usedOpenFileIds: Set<string>
): OpenFile[] {
  const files: OpenFile[] = []
  for (const [worktreeId, tabs] of Object.entries(session.unifiedTabs ?? {})) {
    if (!validWorktreeIds.has(worktreeId)) {
      continue
    }
    for (const tab of tabs) {
      const id = tab.contentType === 'workflow' ? (tab.entityId ?? tab.id) : null
      if (!id || usedOpenFileIds.has(id)) {
        continue
      }
      usedOpenFileIds.add(id)
      // The view's host is the tab's stamped owner, so the file carries none of its own.
      files.push({
        id,
        filePath: id,
        // A tab only a frame drew may carry no label; the view renames itself once shown.
        relativePath: tab.label || translate('workflow.menu.title', 'Workflow'),
        worktreeId,
        language: 'plaintext',
        isDirty: false,
        mode: 'workflow'
      })
    }
  }
  return files
}
