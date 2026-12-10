import { getDiskBaselineSignature } from '../../../../../../shared/file-write/disk-baseline-signature'
import { isGitRepoKind } from '../../../../../../shared/repository/repo-kind'
import {
  sanitizeWorkspaceSetupDraft,
  type WorkspaceSetupDraft
} from '../../../../../../shared/workflow/workspace-setup-draft'
import { savedWorkspaceDraft } from '../../../../../../shared/workflow/workspace-setup-saved-rules'
import { foldWorkspacePath } from '../../../../../../shared/workspace-kit/workspace-repo-folder'
import type { WorkspaceSettingsBaseline } from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkspaceSetupHostFacts } from '../../../../../../shared/workflow/workspace-setup-host-ops'
import {
  WORKSPACE_INSTRUCTIONS_PATH,
  WORKSPACE_RULES_DIR
} from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import {
  readWorkspaceRootText,
  readWorkspaceRuleTexts
} from '../../workspace-kit/workspace-kit-snapshot'
import { gitFactsOf, readRepoGitFacts } from './workspace-setup-detection'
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
  const saved = savedWorkspaceDraft(
    read.text,
    await readWorkspaceRuleTexts(root.files, root.rootPath)
  )
  if (!saved) {
    return null
  }
  const { ruleSignatures } = saved
  const draft = await withRepoBranches(root, saved.draft)
  return {
    instructionsSignature: getDiskBaselineSignature(read.text),
    ruleSignatures,
    // Sanitized like every stored draft, so untouched settings compare equal to it.
    draft: sanitizeWorkspaceSetupDraft({
      ...draft,
      workspaceGit: { ...draft.workspaceGit, rootHasGit: isGitRepoKind(root.repo) }
    })
  }
}

/** The saved repos' checked-out branches and origins, so the Docs warning and URL match work on the page too. */
async function withRepoBranches(
  root: WorkspaceSetupRoot,
  draft: WorkspaceSetupDraft
): Promise<WorkspaceSetupDraft> {
  if (draft.kind !== 'multi-repo') {
    return draft
  }
  const facts = await readRepoGitFacts(
    root,
    draft.repos.map((repo) => repo.path)
  )
  return facts
    ? {
        ...draft,
        repos: draft.repos.map((repo) => {
          const { branch, remoteUrl, lastCommitAt, hasAgentsMd, detectedStack } = gitFactsOf(
            facts,
            repo.path
          )
          return {
            ...repo,
            branch: branch ?? null,
            ...(remoteUrl !== undefined ? { remoteUrl } : {}),
            ...(lastCommitAt !== undefined ? { lastCommitAt } : {}),
            ...(hasAgentsMd !== undefined ? { hasAgentsMd } : {}),
            ...(detectedStack !== undefined ? { detectedStack } : {})
          }
        })
      }
    : draft
}

/**
 * The edits started from exactly the instructions text and the rule files the host reads now; a missing file never
 * holds.
 */
export function settingsBaselineHolds(
  baseline: WorkspaceSettingsBaseline,
  facts: WorkspaceSetupHostFacts
): boolean {
  const text = facts.files[WORKSPACE_INSTRUCTIONS_PATH]?.text
  if (
    typeof text !== 'string' ||
    getDiskBaselineSignature(text) !== baseline.instructionsSignature
  ) {
    return false
  }
  const prefix = `${WORKSPACE_RULES_DIR}/`
  const now = new Map(
    Object.entries(facts.files).flatMap(([path, file]) =>
      path.startsWith(prefix) && typeof file.text === 'string'
        ? [[foldWorkspacePath(path.slice(prefix.length)), file.text] as const]
        : []
    )
  )
  return Object.entries(baseline.ruleSignatures ?? {}).every(([key, signature]) => {
    const current = now.get(key)
    return current !== undefined && getDiskBaselineSignature(current) === signature
  })
}
