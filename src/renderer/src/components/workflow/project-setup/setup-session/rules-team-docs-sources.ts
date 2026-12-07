// 3.5 Rules reads team docs: the Docs draft's sources with the host's answer from the last plan read, for the
// Rules chat's block, every rules prompt and the team docs updates of a running Rules chat.
import { useAppStore } from '@/store'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupPathState } from '../../../../../../shared/workflow/workspace-setup-host-ops'
import {
  rulesTeamDocsSources,
  type RulesTeamDocsSource
} from '../../../../../../shared/workflow/workspace-setup-rules-team-docs'
import type {
  RulesPromptTeamDocs,
  RulesPromptTeamDocsSource
} from '../../../../../../shared/workspace-kit/setup-chat-prompts'
import { workspaceSetupPath, type WorkspaceSetupRoot } from '../engine/workspace-setup-root'

const NO_PATHS: Readonly<Record<string, WorkspaceSetupPathState>> | null = null

/** The host's path states for team docs folders, as the last plan read left them. */
export function useTeamDocsPathStates(
  workspaceKey: string
): Readonly<Record<string, WorkspaceSetupPathState>> | null {
  return useAppStore(
    (state) => state.workspaceSetupChatLiveByWorkspace[workspaceKey]?.teamDocsPaths ?? NO_PATHS
  )
}

/** The Docs draft's team docs as Rules sources, with the host's answer (re-rendered when either changes). */
export function useRulesTeamDocsSources(
  workspaceKey: string,
  draft: WorkspaceSetupDraft
): RulesTeamDocsSource[] {
  return rulesTeamDocsSources(draft, useTeamDocsPathStates(workspaceKey))
}

export function readTeamDocsPathStates(
  workspaceKey: string
): Readonly<Record<string, WorkspaceSetupPathState>> | null {
  return (
    useAppStore.getState().workspaceSetupChatLiveByWorkspace[workspaceKey]?.teamDocsPaths ?? null
  )
}

/** The sources' scope in the agent's words (English, like the rest of the prompt). */
function promptScope(source: RulesTeamDocsSource): string {
  return source.repoPath === null ? 'whole workspace' : `docs of ${source.repoPath}`
}

/** Readable sources with the absolute path on the agent's host; sources cloned on Apply by their link path only. */
export function rulesPromptTeamDocs(
  sources: readonly RulesTeamDocsSource[],
  root: Pick<WorkspaceSetupRoot, 'rootPath'>
): RulesPromptTeamDocs {
  const entry = (source: RulesTeamDocsSource, read: boolean): RulesPromptTeamDocsSource => ({
    scope: promptScope(source),
    linkPath: source.linkPath,
    ...(read
      ? {
          readPath:
            source.kind === 'external-folder'
              ? source.linkPath
              : workspaceSetupPath(root, source.linkPath)
        }
      : {})
  })
  return {
    readable: sources.filter((source) => source.status === 'readable').map((s) => entry(s, true)),
    afterApply: sources
      .filter((source) => source.status === 'after-apply')
      .map((s) => entry(s, false))
  }
}

/** The rules prompt's team docs for this workspace now. */
export function rulesPromptTeamDocsFor(
  workspaceKey: string,
  draft: WorkspaceSetupDraft,
  root: Pick<WorkspaceSetupRoot, 'rootPath'>
): RulesPromptTeamDocs {
  return rulesPromptTeamDocs(
    rulesTeamDocsSources(draft, readTeamDocsPathStates(workspaceKey)),
    root
  )
}
