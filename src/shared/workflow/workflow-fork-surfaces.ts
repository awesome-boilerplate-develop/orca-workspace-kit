// Orca surfaces the workflow-only fork drops (sidebar spec S1-S2). One switch each, so upstream code stays intact.

/** The app rail and its Activity inbox; forced off for every profile, with its setting hidden. */
export const APP_RAIL_AVAILABLE: boolean = false

/** The sidebar's destination rows (Tasks, Automations, Artifacts, Skills, Mobile); Projects lists only the active workspace tab (S7). */
export const SIDEBAR_DESTINATION_ROWS_AVAILABLE: boolean = false

/** The Projects header's Add project button; a workspace is added from the tab row's + instead (S7). */
export const SIDEBAR_ADD_PROJECT_AVAILABLE: boolean = false
