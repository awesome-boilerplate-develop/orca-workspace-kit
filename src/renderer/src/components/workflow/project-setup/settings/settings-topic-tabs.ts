import type { Translate } from '@/i18n/use-translate'
import type { WorkspaceSettingsChange } from '../../../../../../shared/workflow/workspace-settings-changes'
import type { WorkspaceSetupPlanProblem } from '../../../../../../shared/workflow/workspace-setup-plan'

/** The settings page's topics (3.11), in tab order. */
export const SETTINGS_TOPICS = [
  'agent',
  'repositories',
  'git',
  'docs',
  'skills',
  'rules',
  'work-source',
  'agent-instructions'
] as const

export type SettingsTopic = (typeof SETTINGS_TOPICS)[number]

export function settingsTopicTitle(topic: SettingsTopic, single: boolean, t: Translate): string {
  switch (topic) {
    case 'agent':
      return t('workflow.setup.agent', 'Agent')
    case 'repositories':
      return single
        ? t('workflow.setup.repository', 'Repository')
        : t('workflow.workspace.repositories', 'Repositories')
    case 'git':
      return single
        ? t('workflow.setup.localFiles', 'Local files')
        : t('workflow.setup.workspaceGit', 'Workspace Git')
    case 'skills':
      return t('workflow.setup.step.skills', 'Skills & subagents')
    case 'rules':
      return t('workflow.workspace.rules', 'Rules')
    case 'docs':
      return t('workflow.setup.docs', 'Knowledge')
    case 'work-source':
      return t('workflow.setup.step.workSource', 'Work Source')
    case 'agent-instructions':
      return t('workflow.setup.agentInstructions', 'Agent Instructions')
  }
}

function topicOfChange(change: WorkspaceSettingsChange): SettingsTopic {
  switch (change.kind) {
    case 'agent':
    case 'default-agent':
    case 'language':
      return 'agent'
    case 'repo':
    case 'pending-clone-urls':
      return 'repositories'
    case 'team-docs':
    case 'repo-docs':
      return 'docs'
    case 'skills':
      return 'skills'
    case 'rule-file':
    case 'rules':
      return 'rules'
    case 'claude-import':
      return 'agent-instructions'
    case 'work-source':
      return 'work-source'
  }
}

const PROBLEM_TOPIC_FIELDS: Record<string, SettingsTopic> = {
  agent: 'agent',
  repos: 'repositories',
  kind: 'repositories',
  git: 'git',
  workspaceGit: 'git',
  localFiles: 'git',
  rules: 'rules',
  skills: 'skills',
  docs: 'docs'
}

function topicOfProblem(problem: WorkspaceSetupPlanProblem): SettingsTopic | null {
  return PROBLEM_TOPIC_FIELDS[problem.field.split('.')[0]] ?? null
}

/** The topics holding unsaved changes, from the same change list the bar counts. */
export function changedSettingsTopics(
  changes: readonly WorkspaceSettingsChange[]
): ReadonlySet<SettingsTopic> {
  return new Set(changes.map(topicOfChange))
}

export function problemSettingsTopics(
  problems: readonly WorkspaceSetupPlanProblem[]
): ReadonlySet<SettingsTopic> {
  return new Set(problems.map(topicOfProblem).filter((topic) => topic !== null))
}

export function firstTopicIn(topics: ReadonlySet<SettingsTopic>): SettingsTopic | null {
  return SETTINGS_TOPICS.find((topic) => topics.has(topic)) ?? null
}

export function isSettingsTopic(value: string): value is SettingsTopic {
  return SETTINGS_TOPICS.some((topic) => topic === value)
}
