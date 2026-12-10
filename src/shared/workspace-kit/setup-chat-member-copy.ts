// What Orca says to the setup agent for the member (3.2): prompt chips and placement requests, in the Prompt language.
// Separate from the app's UI catalogs: the Prompt language need not be an app language (Vietnamese is not one).

type MemberCopy = {
  suggestRules: string
  organizeAgentsMd: string
  addNoPushMain: string
  addConventionalCommits: string
  /** `{{rule}}` is the rule's text, `{{id}}` its id in the rule plan. */
  placeRule: string
  describeRepositories: string
}

const ENGLISH: MemberCopy = {
  suggestRules: 'Suggest rules for this repo',
  organizeAgentsMd: 'Organize my AGENTS.md',
  addNoPushMain: 'Add: never push directly to main',
  addConventionalCommits: 'Add: use conventional commits',
  placeRule: 'Place rule {{id}} in the best rule file and keep its id: “{{rule}}”',
  describeRepositories: 'Write a one-sentence description for each repository that is missing one.'
}

const MEMBER_COPY: Record<string, MemberCopy> = {
  en: ENGLISH,
  vi: {
    suggestRules: 'Gợi ý rule cho repo này',
    organizeAgentsMd: 'Sắp xếp AGENTS.md của tôi',
    addNoPushMain: 'Thêm: không push thẳng lên main',
    addConventionalCommits: 'Thêm: dùng conventional commits',
    placeRule: 'Xếp rule {{id}} vào file phù hợp và giữ nguyên id: “{{rule}}”',
    describeRepositories: 'Viết mô tả một câu cho các repository còn thiếu mô tả.'
  }
}

export type SetupChatMemberCopyKey = keyof MemberCopy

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
