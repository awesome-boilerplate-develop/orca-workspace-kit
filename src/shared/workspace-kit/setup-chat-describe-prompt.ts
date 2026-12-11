// The Repositories step's "Suggest descriptions with AI" prompt (3.3): sent when the member presses the chip.
import { inlineUntrusted } from '../quoted-text-fence'
import { setupPlanJsonSchema } from './setup-plan-schema'
import { scanLines, type SetupChatScanRepo } from './setup-chat-scan-lines'
import { SETUP_CHAT_PROMPT_HEADER } from './setup-chat-prompt-fold'
import { teamDocsSourceLines } from './setup-chat-team-docs-lines'
import { renderSetupPrompt } from './setup-prompt-registry'
import {
  jsonSchemaBlock,
  memberMessageLines,
  promptHostValues,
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
  const body = renderSetupPrompt('describe-repositories', {
    ...promptHostValues('setup-plan', input),
    target: SETUP_CHAT_DRAFT_PATHS['setup-plan'],
    scan: scanLines(input.scan).join('\n'),
    repoRows: descriptionRows(input.repos).join('\n'),
    noRepoRows: input.repos.length === 0,
    teamKnowledgeSources: teamDocsSourceLines(input.teamDocs).join('\n'),
    schema: jsonSchemaBlock(setupPlanJsonSchema(input.roles))
  })
  return [
    `${SETUP_CHAT_PROMPT_HEADER} describe-repositories prompt v${SETUP_CHAT_PROMPT_VERSION}`,
    '',
    body,
    ...memberMessageLines(input.promptNonce, input.message)
  ].join('\n')
}
