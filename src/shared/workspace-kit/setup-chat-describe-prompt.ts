// The Repositories step's "Suggest descriptions with AI" prompt (3.3): sent when the member presses the chip.
import { inlineUntrusted } from '../quoted-text-fence'
import { setupPlanJsonSchema } from './setup-plan-schema'
import { scanLines, type SetupChatScanRepo } from './setup-chat-scan-lines'
import { SETUP_CHAT_PROMPT_HEADER } from './setup-chat-prompt-fold'
import { teamDocsSourceLines } from './setup-chat-team-docs-lines'
import { workspaceLanguagePromptName } from './workspace-language'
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
import type { RulesPromptTeamDocs } from './setup-chat-team-docs-lines'

export type RepositoriesDescribePromptInput = SetupChatPromptHost & {
  scan: { repos: readonly SetupChatScanRepo[]; complete: boolean }
  /** Included repositories as the preview shows them; `yours` marks a description the member typed. */
  repos: readonly { path: string; what: string; yours: boolean }[]
  teamDocs?: RulesPromptTeamDocs
  /** The chip's label, shown as the member's message after the instructions. */
  message: string
}

function descriptionRows(repos: RepositoriesDescribePromptInput['repos']): string[] {
  return repos.map((repo) => {
    const path = inlineUntrusted(repo.path, 260)
    if (repo.what === '') {
      return `- ${path}: no description`
    }
    const what = inlineUntrusted(repo.what, 120)
    return `- ${path}: ${what} (${repo.yours ? "the member's own, never change it" : "the agent's own"})`
  })
}

export function buildRepositoriesDescribePrompt(input: RepositoriesDescribePromptInput): string {
  const target = SETUP_CHAT_DRAFT_PATHS['setup-plan']
  const files = workspaceLanguagePromptName(input.language.files)
  const prompt = workspaceLanguagePromptName(input.language.prompt)
  const teamLines = teamDocsSourceLines(input.teamDocs)
  return [
    `${SETUP_CHAT_PROMPT_HEADER} describe-repositories prompt v${SETUP_CHAT_PROMPT_VERSION}`,
    '',
    'You are helping the member set up an Aurox workspace that holds several Git repositories (your current folder is the workspace root). The member asked you to suggest a description for each repository; Aurox shows them in the preview "Will be written on Apply" and the member can edit each one.',
    '',
    ...scanLines(input.scan),
    '',
    'Included repositories and their descriptions now:',
    ...(input.repos.length > 0 ? descriptionRows(input.repos) : ['- None.']),
    '',
    ...(teamLines.length > 0 ? [...teamLines, ''] : []),
    'How to work:',
    ...SAFETY_LINES,
    ...languageLines(input.language, 'each description'),
    "- Read the team knowledge above first (when there is any), and each repository's own knowledge (README, docs, glossary), so the descriptions use the product's name and terms.",
    '- Look at each included repository: its README, its manifest (`package.json` or similar) and its top-level folders. Do not copy the README.',
    `- For each repository with no description, write \`what\`: one sentence of about 12 words in ${files} saying what the repository does for the product and who uses it, for example "Admin console where clinic staff manage bookings, pets and schedules". No marketing words, no library or framework names, no parentheses. At most 100 characters.`,
    "- When every repository already has a description, rewrite only the agent's own ones, and only where they can be clearer.",
    '- Never change a description the member wrote. Do not change roles, `stack` or the repository list unless the member asks.',
    `- ${target} holds the whole plan: keep every other field and repository as they are, and change only \`repos[].what\`. Write it as JSON that matches this JSON Schema:`,
    jsonSchemaBlock(setupPlanJsonSchema(input.roles)),
    ...checkAndEndLines('setup-plan', input),
    `- Reply in ${prompt} in two or three sentences. Do not repeat the descriptions (the member sees them in Aurox's preview). Mention the private repositories and the ones with no commit in the last 12 months.`,
    ...memberMessageLines(input.promptNonce, input.message)
  ].join('\n')
}
