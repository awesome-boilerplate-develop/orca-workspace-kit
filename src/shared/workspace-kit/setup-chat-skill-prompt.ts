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
    `Types (\`type\`): ${SKILL_ITEM_TYPES.map((type) => `\`${type}\``).join(', ')}.`,
    "- `repo-specific` (the default for every item a repository holds, even when the same name and the same content are in several repositories): it stays in its repository and is linked in the root with that repository's prefix, for example `/api-deploy` and `/web-deploy`. A skill can rely on its repository (relative paths, packages, test commands, its AGENTS.md), and the prefix tells the agent which repository it is for.",
    '- `shared`: one copy goes to the root, from the repository named in `from`. Only the member chooses it. You may suggest it in your reply with a reason (for example the copies are identical and use nothing from their repository), but keep the row `repo-specific` in the plan unless the member asks for `shared`.',
    '- `installed`: from a marketplace or plugin. Aurox leaves it as it is: it is neither linked nor copied.',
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
