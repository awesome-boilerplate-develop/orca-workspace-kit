/** A saved bullet listed read-only: where it lives and its text (cut short). */
export type SavedReadOnlyRule = { place: 'always' | 'rule' | 'docs'; file?: string; text: string }

export const MAX_READ_ONLY_DISPLAY_ROWS = 500
export const MAX_READ_ONLY_DISPLAY_CHARS = 300

/** The saved rules are more than the pane holds: shown read-only (listed from the read, never rows), never edited. */
export type SavedReadOnlyState = {
  savedReadOnly?: boolean
  savedReadOnlyRows?: SavedReadOnlyRule[]
}
