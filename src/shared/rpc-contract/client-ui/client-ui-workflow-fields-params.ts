import { z } from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'

/** The workflow fork's per-client view: menu choice per workspace, workspace tabs, migrated hosts. */
export const ClientUiWorkflowFields = {
  workflowMenuByWorkspace: lazyZodSchema(() => z.record(z.string(), z.string()).optional()),
  workflowWorkspaceRepoIds: lazyZodSchema(() => z.array(z.string()).optional()),
  workflowWorkspaceMigratedHostIds: lazyZodSchema(() => z.array(z.string()).optional()),
  workflowEmptiedRepoIds: lazyZodSchema(() => z.array(z.string()).optional()),
  // Shape-checked by normalizeWorkspaceSetupSessions where it is read and written.
  workspaceSetupByWorkspace: lazyZodSchema(() => z.record(z.string(), z.unknown()).optional())
}
