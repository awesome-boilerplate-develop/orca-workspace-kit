import type { LockedReason } from '../workspace-kit/markdown-line-scan'

/** Why a saved bullet is listed read-only instead of being a row. */
export type SavedLockReason =
  | LockedReason
  | 'too-long'
  | 'case-collision'
  | 'over-limit'
  | 'unreadable'

/** A saved bullet listed read-only: where it lives, its text (cut short) and why it is not a row. */
export type SavedReadOnlyRule = {
  place: 'always' | 'rule' | 'docs'
  file?: string
  text: string
  reason?: SavedLockReason
}

export const MAX_READ_ONLY_DISPLAY_ROWS = 500
export const MAX_READ_ONLY_DISPLAY_CHARS = 300

/** The saved rules are more than the pane holds, or some are locked: listed from the read, never rows, never written. */
export type SavedReadOnlyState = {
  savedReadOnly?: boolean
  savedReadOnlyRows?: SavedReadOnlyRule[]
}
