import {
  isMissingRuntimePathError,
  statRuntimePath
} from '@/runtime/files/metadata/runtime-file-metadata-client'
import { workspaceSetupPath, type WorkspaceSetupRoot } from './workspace-setup-root'

// Kept apart from the plan inputs: the workspace tabs ask this at startup and must not load the Setup planner.
/** Read-only: whether a root-relative path exists on the host; throws when the host cannot answer. */
export async function workspaceSetupPathExists(
  root: WorkspaceSetupRoot,
  path: string
): Promise<boolean> {
  try {
    await statRuntimePath(root.files, workspaceSetupPath(root, path))
    return true
  } catch (error) {
    if (isMissingRuntimePathError(error)) {
      return false
    }
    throw error
  }
}
