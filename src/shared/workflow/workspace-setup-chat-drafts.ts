// The setup agent's draft artifacts (spec 3.12, D5 exception) and Orca's read of each. Only these names can
// ever be the agent's, and only a version read at the agent's own turn is attributed to it; the host deletes a file
// only while its content is still that version.
import type { JsonCardIssue } from '../schema/json-card-parse'

export const SETUP_DRAFT_FILE_NAMES = [
  'setup-plan.json',
  'rule-plan.json',
  'skill-plan.json'
] as const
export type SetupDraftFileName = (typeof SETUP_DRAFT_FILE_NAMES)[number]

/** A draft larger than this is never read or transferred (the CLI check refuses it too): no plan needs it. */
export const SETUP_DRAFT_MAX_BYTES = 256 * 1024

/**
 * One draft as the host read it from a single opened file, never more than SETUP_DRAFT_MAX_BYTES + 1 bytes:
 * `text` null is not UTF-8 text; `identity` is the host's identity of that same open file.
 */
export type SetupDraftHostRead =
  | { status: 'missing' }
  | { status: 'too-large' }
  | { status: 'unreadable'; message: string }
  | { status: 'read'; text: string | null; signature: string; identity: string }

/** A draft's content hash; text that is not UTF-8 gets a fixed one. */
export function setupDraftSignature(
  text: string | null,
  signText: (text: string) => string
): string {
  return text === null ? 'binary' : signText(text)
}

/** What the host showed for one artifact. `unknown`: it could not answer, which proves nothing either way. */
export type SetupDraftObservation =
  | { status: 'missing' }
  | { status: 'unknown' }
  | { status: 'present'; signature: string }

/** The artifacts as they were before the agent first ran; never the agent's work. */
export type SetupDraftBaseline = Partial<Record<SetupDraftFileName, SetupDraftObservation>>

/**
 * A version of an artifact attributed to the agent: read at the agent's turn end, or while its turn ran, for the
 * current launch. Cleanup deletes the file only while its content still has this hash.
 */
export type SetupDraftClaim = { name: SetupDraftFileName; signature: string }

/**
 * The session's claims after a read made at (or during) one of the agent's turns. Only the two artifacts count, and
 * only when their baseline is known and the file differs from it; an unknown baseline claims nothing (fails closed).
 * Reads while the agent is idle (the watcher, the final read after a stop) never call this: they cannot tell the
 * agent's write from a member's.
 */
export function attributeSetupDrafts(
  baseline: SetupDraftBaseline,
  observed: Partial<Record<string, SetupDraftObservation>>,
  previous: readonly SetupDraftClaim[]
): SetupDraftClaim[] {
  return SETUP_DRAFT_FILE_NAMES.flatMap((name): SetupDraftClaim[] => {
    const before = baseline[name]
    const now = observed[name]
    const prior = previous.filter((claim) => claim.name === name)
    if (!before || before.status === 'unknown') {
      return []
    }
    if (!now || now.status !== 'present') {
      return prior
    }
    if (before.status === 'present' && before.signature === now.signature) {
      return []
    }
    return [{ name, signature: now.signature }]
  })
}

/** Whether a version differs from the pre-session file, so Orca shows it as a draft (display only, never ownership). */
export function setupDraftChangedSinceBaseline(
  baseline: SetupDraftObservation | undefined,
  signature: string
): boolean {
  return !(baseline?.status === 'present' && baseline.signature === signature)
}

/** The host's check right before deleting: the file's content is still the version the agent wrote. */
export function setupDraftStillClaimed(claim: SetupDraftClaim, onHostSignature: string): boolean {
  return claim.signature === onHostSignature
}

/**
 * `stale`: there before this session and unchanged (shown as nothing yet). `too-large`: over
 * SETUP_DRAFT_MAX_BYTES. `unreadable`: the host could not answer, which says nothing about the file.
 */
export type SetupChatDraftStatus =
  | 'missing'
  | 'stale'
  | 'valid'
  | 'invalid'
  | 'too-large'
  | 'unreadable'

export type SetupChatDraftRead<P> = {
  status: SetupChatDraftStatus
  plan: P | null
  issues: JsonCardIssue[]
  /** Content signature of what was read; null when nothing was. */
  signature: string | null
  readAt: number
  /** The agent's last finished turn (its host stamp) when Orca read the file; null while none has ended. */
  agentTurnId: number | null
  /** The setup and launch the read belongs to; Review refuses a read made for another. */
  pin: SetupChatReadPin
  /** `unreadable`: the host's error. */
  message?: string
}

/** Which setup session, agent launch and host a read was made for. */
export type SetupChatReadPin = { setupId: string; launchId: string; executionHostId: string }

export function sameSetupChatReadPin(left: SetupChatReadPin, right: SetupChatReadPin): boolean {
  return (
    left.setupId === right.setupId &&
    left.launchId === right.launchId &&
    left.executionHostId === right.executionHostId
  )
}

/** Host-facing detail for a draft path that is a folder (shown as the read's message, like a host error). */
export const SETUP_DRAFT_FOLDER_MESSAGE = 'a folder is where this draft file belongs'

/** Agent-facing, like the schema's own messages: the draft is not UTF-8 text. */
export const NOT_TEXT_ISSUE: JsonCardIssue = { field: 'value', message: 'not a text file' }

/** A draft file holds one kind; the shared schema accepts either, so the file name decides which one fits. */
export function wrongDraftKindIssue(expected: string, found: string): JsonCardIssue | null {
  return expected === found
    ? null
    : { field: 'kind', message: `this file holds the ${expected}; write kind "${expected}"` }
}
