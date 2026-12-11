import type { Translate } from '@/i18n/use-translate'
import type { WorkflowMenuGroupId, WorkflowMenuItemId } from './workflow-menu-catalog'

/** Menu item names, shared by the sidebar menu and the workflow tab title. */
export function workflowMenuItemLabels(t: Translate): Record<WorkflowMenuItemId, string> {
  return {
    overview: t('workflow.menu.overview', 'Overview'),
    board: t('workflow.menu.board', 'Board'),
    'story-plan': t('workflow.menu.storyPlan', 'Story Plan'),
    'local-board': t('workflow.menu.localBoard', 'Local Board'),
    sessions: t('workflow.menu.sessions', 'Sessions'),
    handoff: t('workflow.menu.handoff', 'Handoff'),
    'project-docs': t('workflow.menu.projectDocs', 'Personal docs'),
    'project-setup': t('workflow.menu.projectSetup', 'Project Setup')
  }
}

export function workflowMenuGroupLabels(t: Translate): Record<WorkflowMenuGroupId, string> {
  return {
    intake: t('workflow.menu.groupIntake', 'Intake'),
    execution: t('workflow.menu.groupExecution', 'Execution')
  }
}
