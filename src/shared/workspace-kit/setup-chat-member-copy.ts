// What Orca says to the setup agent for the member (3.2): prompt chips and placement requests, in the Prompt language.
// Separate from the app's UI catalogs: the Prompt language need not be an app language (Vietnamese is not one).

type MemberCopy = {
  suggestRules: string
  organizeAgentsMd: string
  addNoPushMain: string
  addConventionalCommits: string
  /** `{{rule}}` is the rule's text, `{{id}}` its id in the rule plan. */
  placeRule: string
}

const ENGLISH: MemberCopy = {
  suggestRules: 'Suggest rules for this repo',
  organizeAgentsMd: 'Organize my AGENTS.md',
  addNoPushMain: 'Add: never push directly to main',
  addConventionalCommits: 'Add: use conventional commits',
  placeRule: 'Place rule {{id}} in the best rule file and keep its id: “{{rule}}”'
}

const MEMBER_COPY: Record<string, MemberCopy> = {
  en: ENGLISH,
  vi: {
    suggestRules: 'Gợi ý rule cho repo này',
    organizeAgentsMd: 'Sắp xếp AGENTS.md của tôi',
    addNoPushMain: 'Thêm: không push thẳng lên main',
    addConventionalCommits: 'Thêm: dùng conventional commits',
    placeRule: 'Xếp rule {{id}} vào file phù hợp và giữ nguyên id: “{{rule}}”'
  }
}

export type SetupChatMemberCopyKey = keyof MemberCopy

/** The Suggest rules chip's words in any language Orca has copy for (a queued settings chip counts too). */
export function isSuggestRulesRequest(text: string): boolean {
  const key = text.trim().toLowerCase()
  return Object.values(MEMBER_COPY).some((copy) => copy.suggestRules.toLowerCase() === key)
}

/** The member's message in `language` (a BCP 47 tag); English when Orca has no copy for that language. */
export function setupChatMemberCopy(
  language: string,
  key: SetupChatMemberCopyKey,
  values: { rule?: string; id?: string } = {}
): string {
  const base = language.split('-')[0]?.toLowerCase() ?? ''
  const copy = (MEMBER_COPY[language] ?? MEMBER_COPY[base] ?? ENGLISH)[key]
  return copy.replace('{{rule}}', values.rule ?? '').replace('{{id}}', values.id ?? '')
}
