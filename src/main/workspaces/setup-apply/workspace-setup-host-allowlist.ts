// The host decides what a setup op may touch: only Orca's documented setup files, with Orca's own edit shapes.
import { isDeepStrictEqual } from 'node:util'
import type { WorkspaceFileEdit } from '../../../shared/workspace-kit/workspace-file-edit'
import {
  AGENTS_MD_FILE,
  agentsMdBlock,
  claudeAgentsImportBlock,
  GITIGNORE_FILE,
  PERSONAL_DOCS_DIR,
  WORKSPACE_INSTRUCTIONS_PATH,
  WORKSPACE_RULES_DIR,
  WORKSPACE_SETUP_DRAFT_DIR,
  WORKSPACE_SKELETON_DIRS,
  workspaceGitignoreBlock
} from '../../../shared/workspace-kit/workspace-managed-blocks'
import { workspaceRelativePathError } from '../../../shared/workspace-kit/workspace-relative-path'
import type { WorkspaceSetupHostOp } from '../../../shared/workflow/workspace-setup-host-ops'
import { WorkspaceSetupRefusal } from './workspace-setup-containment'

const RULE_FILE_RE = /^\.workspace\/rules\/[^/]+\.md$/i

function isRuleFile(path: string): boolean {
  return (
    RULE_FILE_RE.test(path) &&
    workspaceRelativePathError(path.slice(WORKSPACE_RULES_DIR.length + 1)) === null
  )
}

function isSkeletonFolder(path: string): boolean {
  return WORKSPACE_SKELETON_DIRS.some((folder) => folder === path)
}

/** Files setup may read for Review. */
function isReadableSetupFile(path: string): boolean {
  return (
    path === AGENTS_MD_FILE ||
    path === GITIGNORE_FILE ||
    path === WORKSPACE_INSTRUCTIONS_PATH ||
    isRuleFile(path)
  )
}

/** `.gitignore` gets only Orca's block of `/repo/` lines plus the fixed secret patterns. */
function isOrcaGitignoreBlock(edit: WorkspaceFileEdit): boolean {
  if (edit.type !== 'marked-block') {
    return false
  }
  const repoPaths = edit.block.lines.flatMap((line) => {
    const match = /^\/(.+)\/$/.exec(line)
    return match ? [match[1].replace(/\\([*?[\]])/g, '$1')] : []
  })
  const prefixes = edit.block.lines.flatMap((line) => {
    const match = /^\.claude\/skills\/([a-z0-9]{3,14})-\*$/.exec(line)
    return match ? [match[1]] : []
  })
  try {
    return isDeepStrictEqual(edit.block, workspaceGitignoreBlock(repoPaths, prefixes))
  } catch {
    return false
  }
}

function requirementsAllowed(edit: WorkspaceFileEdit): boolean {
  return (
    edit.type !== 'splice-file' ||
    (edit.requires ?? []).every((need) =>
      need.path === WORKSPACE_INSTRUCTIONS_PATH
        ? need.place !== 'rule'
        : isRuleFile(need.path) && need.place === 'rule'
    )
  )
}

function editAllowed(path: string, edit: WorkspaceFileEdit): boolean {
  if (!requirementsAllowed(edit)) {
    return false
  }
  if (path === AGENTS_MD_FILE) {
    return isDeepStrictEqual(edit, { type: 'marked-block', block: agentsMdBlock() })
  }
  if (path === GITIGNORE_FILE) {
    return isOrcaGitignoreBlock(edit)
  }
  if (path === WORKSPACE_INSTRUCTIONS_PATH) {
    return edit.type === 'instructions' || edit.type === 'splice-file'
  }
  return isRuleFile(path) && (edit.type === 'rule-file' || edit.type === 'splice-file')
}

/** Refuses any op outside Project Setup's documented targets, whatever the caller (renderer or paired client). */
export function assertWorkspaceSetupOpAllowed(op: WorkspaceSetupHostOp): void {
  const refuse = (what: string): never => {
    throw new WorkspaceSetupRefusal(`Project Setup does not touch ${what}.`)
  }
  if (op.op === 'inspect') {
    op.files.filter((path) => !isReadableSetupFile(path)).forEach(refuse)
    op.paths
      .filter((path) => path !== PERSONAL_DOCS_DIR && path !== WORKSPACE_SETUP_DRAFT_DIR)
      .forEach(refuse)
    op.folders?.filter((path) => !isSkeletonFolder(path)).forEach(refuse)
    op.agentsMdRepos?.filter((path) => workspaceRelativePathError(path) !== null).forEach(refuse)
  } else if (op.op === 'edit-file' && !editAllowed(op.path, op.edit)) {
    refuse(`${op.path} with that change`)
  } else if (op.op === 'append-rule-lines' && !isRuleFile(op.path)) {
    refuse(op.path)
  } else if (
    op.op === 'ensure-dir' &&
    (op.gitkeep ? !isSkeletonFolder(op.path) : op.path !== PERSONAL_DOCS_DIR)
  ) {
    refuse(op.path)
  } else if (
    op.op === 'claude-import' &&
    !isDeepStrictEqual(op.edit, { type: 'marked-block', block: claudeAgentsImportBlock() })
  ) {
    refuse(`${op.fileName} with that change`)
  } else if (op.op === 'skills-scan' || op.op === 'skills-apply') {
    // Repos are child folders by name; the item names and prefixes are checked per item, where a bad one is skipped.
    op.repos
      .filter((repo) => repo === '.' || workspaceRelativePathError(repo) !== null)
      .forEach(refuse)
  }
  // path-states is read-only; clone-admission, info-exclude and remove-setup-drafts validate their own inputs.
}
