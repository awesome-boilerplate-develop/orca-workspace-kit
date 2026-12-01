// How a setup chat launch prompt splits for the transcript (3.2); dependency-free so native chat can import it.

/** First line of every prompt Orca launches the setup chat with. */
export const SETUP_CHAT_PROMPT_HEADER = 'Orca Project Setup ·'

const MARKER_PREFIX = '--- End of Orca’s instructions'
const NONCE_PATTERN = /^[A-Za-z0-9-]{8,64}$/

/** Ends Orca's instructions; the member's message (if any) follows. The nonce ties it to one recorded launch. */
export function setupChatMemberMarker(nonce: string): string {
  return `${MARKER_PREFIX} (${nonce}); the member’s message follows, if any ---`
}

/**
 * A launch prompt split into Orca's instructions and the member's message, only at the marker of a launch Orca
 * recorded (`knownNonce`): pasted look-alikes, quoted markers with another nonce and older prompts stay visible.
 */
export function splitSetupChatPrompt(
  text: string,
  knownNonce: (nonce: string) => boolean
): { instructions: string; memberMessage: string } | null {
  if (!text.startsWith(SETUP_CHAT_PROMPT_HEADER)) {
    return null
  }
  const opening = `\n${MARKER_PREFIX} (`
  for (let start = text.indexOf(opening); start !== -1; start = text.indexOf(opening, start + 1)) {
    const open = start + opening.length
    const nonce = text.slice(open, text.indexOf(')', open))
    if (!NONCE_PATTERN.test(nonce) || !knownNonce(nonce)) {
      continue
    }
    const marker = `\n${setupChatMemberMarker(nonce)}`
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
  if (!text.startsWith(SETUP_CHAT_PROMPT_HEADER)) {
    return []
  }
  const nonces: string[] = []
  const opening = `\n${MARKER_PREFIX} (`
  for (let start = text.indexOf(opening); start !== -1; start = text.indexOf(opening, start + 1)) {
    const open = start + opening.length
    const nonce = text.slice(open, text.indexOf(')', open))
    if (NONCE_PATTERN.test(nonce)) {
      nonces.push(nonce)
    }
  }
  return nonces
}
