/**
 * Setup copy names the agent inline, and before one is chosen the name is "the setup AI". Sentences composed with
 * that name at a sentence start go through here so they begin with a capital, in the template or after a full stop.
 */
export function capitalizeSentenceStarts(text: string): string {
  return text.replace(/(^|[.!?…]\s+)(\p{Ll})/gu, (_match, lead: string, letter: string) => {
    return lead + letter.toLocaleUpperCase()
  })
}
