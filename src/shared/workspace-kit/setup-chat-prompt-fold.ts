// How a setup chat launch prompt splits for the transcript (3.2); dependency-free so native chat can import it.

/** First line of every prompt Orca launches the setup chat with; the transcript folds the text up to the member's part. */
export const SETUP_CHAT_PROMPT_HEADER = 'Orca Project Setup ·'
/** The member's own words after the instructions: shown in the transcript, the rest folds into one line. */
export const SETUP_CHAT_MEMBER_MESSAGE_MARKER = '--- The member’s message ---'

/** A launch prompt split into Orca's instructions and the member's message after the marker (null otherwise). */
export function splitSetupChatPrompt(
  text: string
): { instructions: string; memberMessage: string } | null {
  if (!text.startsWith(SETUP_CHAT_PROMPT_HEADER)) {
    return null
  }
  const at = text.lastIndexOf(`\n${SETUP_CHAT_MEMBER_MESSAGE_MARKER}\n`)
  return at === -1
    ? { instructions: text, memberMessage: '' }
    : {
        instructions: text.slice(0, at),
        memberMessage: text.slice(at + SETUP_CHAT_MEMBER_MESSAGE_MARKER.length + 2).trim()
      }
}
