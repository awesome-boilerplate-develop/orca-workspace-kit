// The Skills & subagents step's prompt (3.6b): the scanned items, the target file, its schema and the secret rule.
import { inlineUntrusted } from '../quoted-text-fence'
import { SKILL_ITEM_TYPES, skillPlanJsonSchema } from './skill-plan-schema'
import { renderSetupPrompt } from './setup-prompt-registry'
import { SETUP_CHAT_PROMPT_HEADER } from './setup-chat-prompt-fold'
import {
  jsonSchemaBlock,
  memberMessageLines,
  promptHostValues,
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
  const body = renderSetupPrompt('skill-plan', {
    ...promptHostValues('skill-plan', input),
    target: SETUP_CHAT_DRAFT_PATHS['skill-plan'],
    skillRows: input.items
      .map(
        (item) =>
          `- ${inlineUntrusted(item.repo, 200)}: ${item.kind} ${inlineUntrusted(item.name, 120)}${item.installed ? ' (installed from a marketplace or plugin)' : ''}`
      )
      .join('\n'),
    noSkillRows: input.items.length === 0,
    itemTypes: SKILL_ITEM_TYPES.map((type) => `\`${type}\``).join(', '),
    schema: jsonSchemaBlock(skillPlanJsonSchema())
  })
  return [
    `${SETUP_CHAT_PROMPT_HEADER} skill-plan prompt v${SETUP_CHAT_PROMPT_VERSION}`,
    '',
    body,
    ...memberMessageLines(input.promptNonce, input.message)
  ].join('\n')
}
