import type { AppState } from '../types'
import {
  SIDEBAR_FULL_AGENT_ROWS_FORCED,
  SIDEBAR_NEW_WORKTREE_CARDS_FORCED
} from '../../../../shared/workflow/workflow-fork-surfaces'
import type { AgentActivityDisplayMode } from '../../../../shared/ui-chrome/ui-chrome-types'
import { DEFAULT_AGENT_ACTIVITY_DISPLAY_MODE } from '../../../../shared/agent-status/presentation/agent-activity-display-mode'

export type DrawnWorktreeCardStyleState = Pick<AppState, 'settings' | 'worktreeCardsIntroChoice'>

/**
 * Whether the sidebar draws the experimental cards. The intro note can preview them without
 * saving, so read this instead of the setting anywhere cards are laid out, drawn, or fed data,
 * or where a control only applies to the drawn style. Toggles for the saved choice read the setting.
 */
export function selectDrawsNewWorktreeCards(state: DrawnWorktreeCardStyleState): boolean {
  return (
    SIDEBAR_NEW_WORKTREE_CARDS_FORCED ||
    state.worktreeCardsIntroChoice === 'new' ||
    state.settings?.experimentalNewWorktreeCardStyle === true
  )
}

/** How cards draw agent activity; read this, not the saved preference, wherever cards lay out agents. */
export function selectDrawnAgentActivityDisplayMode(
  state: Pick<AppState, 'agentActivityDisplayMode'>
): AgentActivityDisplayMode {
  return SIDEBAR_FULL_AGENT_ROWS_FORCED
    ? 'full'
    : (state.agentActivityDisplayMode ?? DEFAULT_AGENT_ACTIVITY_DISPLAY_MODE)
}
