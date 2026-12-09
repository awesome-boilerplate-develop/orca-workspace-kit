// Orca surfaces the workflow-only fork drops (sidebar spec S1-S2). One switch each, so upstream code stays intact.

/** The app rail and its Activity inbox; forced off for every profile, with its setting hidden. */
export const APP_RAIL_AVAILABLE: boolean = false

/** The sidebar's destination rows (Tasks, Automations, Artifacts, Skills, Mobile); Projects lists only the active workspace tab (S7). */
export const SIDEBAR_DESTINATION_ROWS_AVAILABLE: boolean = false

/** The sidebar draws Orca's new worktree cards whatever the saved Card style (S7); the Card style setting is hidden. */
export const SIDEBAR_NEW_WORKTREE_CARDS_FORCED: boolean = true

/** Cards list each agent on its own line ("N agents" row), whatever the saved agent display; its option is gone with the options menu (S7). */
export const SIDEBAR_FULL_AGENT_ROWS_FORCED: boolean = true
