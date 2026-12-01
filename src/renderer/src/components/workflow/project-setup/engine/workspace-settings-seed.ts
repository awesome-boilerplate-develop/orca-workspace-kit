import { getDiskBaselineSignature } from '../../../../../../shared/file-write/disk-baseline-signature'
import { isGitRepoKind } from '../../../../../../shared/repository/repo-kind'
import {
  draftFromWorkspaceConfig,
  sanitizeWorkspaceSetupDraft
} from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSettingsBaseline } from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkspaceSetupHostFacts } from '../../../../../../shared/workflow/workspace-setup-host-ops'
import { readWorkspaceInstructions } from '../../../../../../shared/workspace-kit/workspace-instructions'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import { readWorkspaceRootText } from '../../workspace-kit/workspace-kit-snapshot'
import type { WorkspaceSetupRoot } from './workspace-setup-root'

/**
 * The saved `.workspace/instructions.md` as a draft (roles, team docs, doc links, agent) with the signature of the
 * text it came from. Null when the file is missing or does not parse; a host that cannot answer throws.
 */
export async function readWorkspaceSettingsSeed(
  root: WorkspaceSetupRoot
): Promise<WorkspaceSettingsBaseline | null> {
  const read = await readWorkspaceRootText(root.files, root.rootPath, WORKSPACE_INSTRUCTIONS_PATH)
  if (read.kind !== 'text') {
    return null
  }
  const parsed = readWorkspaceInstructions(read.text)
  if (!parsed.ok) {
    return null
  }
  const draft = draftFromWorkspaceConfig(parsed.config, {
    docLinks: parsed.docLinks,
    rules: [],
    alwaysLines: parsed.alwaysLines
  })
  return {
    instructionsSignature: getDiskBaselineSignature(read.text),
    // Sanitized like every stored draft, so untouched settings compare equal to it.
    draft: sanitizeWorkspaceSetupDraft({
      ...draft,
      workspaceGit: { ...draft.workspaceGit, rootHasGit: isGitRepoKind(root.repo) }
    })
  }
}

/** The settings edits started from exactly the instructions text the host reads now; a missing file never holds. */
export function settingsBaselineHolds(
  baseline: WorkspaceSettingsBaseline,
  facts: WorkspaceSetupHostFacts
): boolean {
  const text = facts.files[WORKSPACE_INSTRUCTIONS_PATH]?.text
  return (
    typeof text === 'string' && getDiskBaselineSignature(text) === baseline.instructionsSignature
  )
}
