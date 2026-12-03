// How a setup chat launch prompt splits for the transcript (3.2); dependency-free so native chat can import it.
import { FORK_PRODUCT_IDENTITY } from '../app-lifecycle/identity/fork-product-identity'

const PRODUCT = FORK_PRODUCT_IDENTITY.productName

/** First line of every prompt this product launches the setup chat with. */
export const SETUP_CHAT_PROMPT_HEADER = `${PRODUCT} Project Setup ·`

const MARKER_PREFIX = `--- End of ${PRODUCT}’s instructions`
// Prompts written before the product name changed stay in saved sessions, so they still fold.
const LEGACY_HEADER = 'Orca Project Setup ·'
const LEGACY_MARKER_PREFIX = '--- End of Orca’s instructions'
const NONCE_PATTERN = /^[A-Za-z0-9-]{8,64}$/

function startsLikeSetupPrompt(text: string): boolean {
  return text.startsWith(SETUP_CHAT_PROMPT_HEADER) || text.startsWith(LEGACY_HEADER)
}

/** Ends the instructions; the member's message (if any) follows. The nonce ties it to one recorded launch. */
export function setupChatMemberMarker(nonce: string): string {
  return `${MARKER_PREFIX} (${nonce}); the member’s message follows, if any ---`
}

type MarkerCandidate = { start: number; nonce: string; prefix: string }

function markerCandidates(text: string): MarkerCandidate[] {
  const found: MarkerCandidate[] = []
  for (const prefix of [MARKER_PREFIX, LEGACY_MARKER_PREFIX]) {
    const opening = `\n${prefix} (`
    for (
      let start = text.indexOf(opening);
      start !== -1;
      start = text.indexOf(opening, start + 1)
    ) {
      const open = start + opening.length
      found.push({ start, nonce: text.slice(open, text.indexOf(')', open)), prefix })
    }
  }
  return found.sort((a, b) => a.start - b.start)
}

/**
 * A launch prompt split into the instructions and the member's message, only at the marker of a launch this product
 * recorded (`knownNonce`): pasted look-alikes, quoted markers with another nonce and older prompts stay visible.
 */
export function splitSetupChatPrompt(
  text: string,
  knownNonce: (nonce: string) => boolean
): { instructions: string; memberMessage: string } | null {
  if (!startsLikeSetupPrompt(text)) {
    return null
  }
  for (const { start, nonce, prefix } of markerCandidates(text)) {
    if (!NONCE_PATTERN.test(nonce) || !knownNonce(nonce)) {
      continue
    }
    const marker = `\n${prefix} (${nonce}); the member’s message follows, if any ---`
    if (text.startsWith(marker, start)) {
      return {
        instructions: text.slice(0, start),
        memberMessage: text.slice(start + marker.length).trim()
      }
    }
  }
  return null
}

/** The nonces a text's markers carry, when it starts like a setup launch prompt (for the store lookup). */
export function setupChatPromptNonces(text: string): string[] {
  if (!startsLikeSetupPrompt(text)) {
    return []
  }
  return markerCandidates(text)
    .filter(({ nonce }) => NONCE_PATTERN.test(nonce))
    .map(({ nonce }) => nonce)
}
