// The Skills & subagents step's prompt (3.6b): the scanned items, the target file, its schema and the secret rule.
import { inlineUntrusted } from '../quoted-text-fence'
import { SKILL_ITEM_TYPES, skillPlanJsonSchema } from './skill-plan-schema'
import { SETUP_CHAT_PROMPT_HEADER } from './setup-chat-prompt-fold'
import {
  checkAndEndLines,
  jsonSchemaBlock,
  languageLines,
  memberMessageLines,
  SAFETY_LINES,
  SETUP_CHAT_DRAFT_PATHS,
  SETUP_CHAT_PROMPT_VERSION,
  type SetupChatPromptHost
} from './setup-chat-prompts'

export type SkillPlanPromptInput = SetupChatPromptHost & {
  /** Items the host scan found; paths are relative to the root. */
  items: readonly { repo: string; kind: 'skill' | 'agent'; name: string; installed: boolean }[]
  /** What the member said to start the chat, shown after the instructions. */
  message: string | null
}

export function buildSkillPlanPrompt(input: SkillPlanPromptInput): string {
  const target = SETUP_CHAT_DRAFT_PATHS['skill-plan']
  const rows = input.items.map(
    (item) =>
      `- ${inlineUntrusted(item.repo, 200)}: ${item.kind} ${inlineUntrusted(item.name, 120)}${item.installed ? ' (installed from a marketplace or plugin)' : ''}`
  )
  return [
    `${SETUP_CHAT_PROMPT_HEADER} skill-plan prompt v${SETUP_CHAT_PROMPT_VERSION}`,
    '',
    'You help the member decide which agent skills and subagents of the repositories every agent in this workspace gets. Aurox links or copies the items you list into the workspace root; the member reviews the plan beside the chat.',
    '',
    'Items Aurox found in `.claude/skills/<name>/SKILL.md` and `.claude/agents/**/*.md` of each repository:',
    ...(rows.length > 0 ? rows : ['- None.']),
    '',
    `Types (\`type\`): ${SKILL_ITEM_TYPES.map((type) => `\`${type}\``).join(', ')}. \`shared\`: the same item is in several repositories and one copy goes to the root. \`duplicate\`: near-copies that differ. \`repo-specific\`: one repository only; it is linked with that repository's prefix. \`installed\`: from a marketplace or plugin; it is linked, never copied.`,
    '',
    'How to work:',
    ...SAFETY_LINES,
    '- Never read, quote or copy `.env` files, keys, tokens or passwords. If a skill or subagent contains one, do not put it in `from`; say in your reply which file it is in, never what the value is.',
    "- Read only the `.claude/skills` and `.claude/agents` folders listed above, and only to tell items apart. Other tools' folders are not touched.",
    ...languageLines(input.language, 'each `why`, `repeatedRules` text and question'),
    '- `repeatedRules`: rules that several skills repeat; the member may move them to the rules step.',
    '- When something is unclear, put a short question in `questions` and keep the rest to what you know.',
    `- Write the plan to ${target} as JSON that matches this JSON Schema:`,
    jsonSchemaBlock(skillPlanJsonSchema()),
    ...checkAndEndLines('skill-plan', input),
    '',
    `Each later message from the member changes the plan: update ${target}, run the check again, reply briefly saying what changed, and end your turn.`,
    ...memberMessageLines(input.promptNonce, input.message)
  ].join('\n')
}
