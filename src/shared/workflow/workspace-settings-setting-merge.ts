// Carries one setting of the member's draft onto a draft read from the changed file (3.11 Reload's three-way merge).
import { foldWorkspacePath } from '../workspace-kit/workspace-repo-folder'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupDraftRepo,
  WorkspaceSetupRuleFile
} from './workspace-setup-draft'
import { workspaceConfigFromDraft } from './workspace-setup-draft'
import type { WorkspaceSettingsChange } from './workspace-settings-changes'
import { withDefaultAgent } from './workspace-settings-default-agent'
import { rebaseRulesEdits } from './workspace-settings-rules'
import { withSkillsSetting } from './workspace-settings-skills'

export function findRepo(
  draft: WorkspaceSetupDraft,
  path: string
): WorkspaceSetupDraftRepo | undefined {
  return draft.repos.find((row) => foldWorkspacePath(row.path) === foldWorkspacePath(path))
}

export function findRule(
  draft: WorkspaceSetupDraft,
  file: string
): WorkspaceSetupRuleFile | undefined {
  return draft.rules.files.find((rule) => foldWorkspacePath(rule.file) === foldWorkspacePath(file))
}

export function withSetting(
  next: WorkspaceSetupDraft,
  mine: WorkspaceSetupDraft,
  change: WorkspaceSettingsChange,
  base: WorkspaceSetupDraft,
  changedFiles: ReadonlySet<string>
): WorkspaceSetupDraft {
  switch (change.kind) {
    case 'agent':
      return {
        ...next,
        agent: withDefaultAgent(
          {
            ...next.agent,
            agentId: mine.agent.agentId,
            recordSetupAgent: mine.agent.recordSetupAgent
          },
          workspaceConfigFromDraft(next).defaultAgent
        )
      }
    case 'default-agent':
      return {
        ...next,
        agent: withDefaultAgent(next.agent, workspaceConfigFromDraft(mine).defaultAgent)
      }
    case 'language': {
      const { language: _theirs, ...rest } = next
      return mine.language ? { ...rest, language: mine.language } : rest
    }
    case 'repo': {
      const row = findRepo(mine, change.path)
      const rest = next.repos.filter(
        (entry) => foldWorkspacePath(entry.path) !== foldWorkspacePath(change.path)
      )
      const at = next.repos.findIndex(
        (entry) => foldWorkspacePath(entry.path) === foldWorkspacePath(change.path)
      )
      const repos = !row
        ? rest
        : at === -1
          ? [...rest, row]
          : [...rest.slice(0, at), row, ...rest.slice(at)]
      return { ...next, repos }
    }
    case 'team-docs':
      return { ...next, docs: { ...mine.docs, links: next.docs.links } }
    case 'repo-docs': {
      const docs = findRepo(mine, change.path)?.docs
      return {
        ...next,
        repos: next.repos.map((row) => {
          if (foldWorkspacePath(row.path) !== foldWorkspacePath(change.path)) {
            return row
          }
          const { docs: _theirs, ...rest } = row
          return docs ? { ...rest, docs } : rest
        })
      }
    }
    case 'rule-file': {
      const rule = findRule(mine, change.file)
      const files = next.rules.files.filter(
        (entry) => foldWorkspacePath(entry.file) !== foldWorkspacePath(change.file)
      )
      return { ...next, rules: { ...next.rules, files: rule ? [...files, rule] : files } }
    }
    case 'rules':
      return {
        ...next,
        rules: rebaseRulesEdits(base.rules, mine.rules, next.rules, changedFiles).rules
      }
    case 'claude-import':
      return { ...next, agentInstructions: mine.agentInstructions }
    case 'pending-clone-urls':
      return { ...next, pendingCloneUrls: mine.pendingCloneUrls }
    case 'work-source':
      return { ...next, workSource: mine.workSource, workSourceFlow: mine.workSourceFlow }
    case 'skills':
      return withSkillsSetting(next, mine)
  }
}
