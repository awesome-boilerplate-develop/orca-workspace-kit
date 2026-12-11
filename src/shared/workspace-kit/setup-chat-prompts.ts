// What Orca tells the setup agent (spec 3.2, 3.5, 3.12). Versioned with the setup-plan / rule-plan schemas: a schema
// change bumps SETUP_CHAT_PROMPT_VERSION. No D9 "Read .workspace/instructions.md first" line: setup writes that file.
import type { JsonCardIssue } from '../schema/json-card-parse'
import { inlineUntrusted, untrustedContent } from '../quoted-text-fence'
import { rulePlanJsonSchema } from './rule-plan-schema'
import { setupPlanJsonSchema } from './setup-plan-schema'
import { WORKSPACE_SETUP_DRAFT_DIR } from './workspace-managed-blocks'
import { encodeWorkspaceRoleList } from './workspace-role-id'
import { FORK_PRODUCT_IDENTITY } from '../app-lifecycle/identity/fork-product-identity'
import { workspaceLanguagePromptName, type WorkspaceLanguage } from './workspace-language'
import { renderSetupPartial, renderSetupPrompt } from './setup-prompt-registry'
import type { SetupPromptValues } from './setup-prompt-template'
import { numberedAgentsMd } from './setup-chat-agents-md-excerpt'
import { SETUP_CHAT_PROMPT_HEADER, setupChatMemberMarker } from './setup-chat-prompt-fold'
import {
  teamDocsLines,
  teamDocsSourceLines,
  type RulesPromptTeamDocs
} from './setup-chat-team-docs-lines'

export type { RulesPromptTeamDocs, RulesPromptTeamDocsSource } from './setup-chat-team-docs-lines'

export const SETUP_CHAT_PROMPT_VERSION = 10

export type SetupChatDraftKind = 'setup-plan' | 'rule-plan' | 'skill-plan'

export const SETUP_CHAT_DRAFT_PATHS: Record<SetupChatDraftKind, string> = {
  'setup-plan': `${WORKSPACE_SETUP_DRAFT_DIR}/setup-plan.json`,
  'rule-plan': `${WORKSPACE_SETUP_DRAFT_DIR}/rule-plan.json`,
  'skill-plan': `${WORKSPACE_SETUP_DRAFT_DIR}/skill-plan.json`
}

import { scanLines, type SetupChatScanRepo } from './setup-chat-scan-lines'

const MAX_FIX_ISSUES = 25

export type { SetupChatScanRepo }

export type SetupChatPromptHost = {
  /** The OS the agent's shell runs on; Windows shells do not expand `${ORCA_CLI_COMMAND:-…}`. */
  platform: NodeJS.Platform | null
  roles: readonly string[]
  /** 3.2: the agent replies in `prompt` and writes file text in `files` (resolved tags). */
  language: WorkspaceLanguage
  /** The launch's marker nonce: the prompt ends with that marker and the member's message (3.2 transcript fold). */
  promptNonce?: string
}

export type SetupPlanPromptInput = SetupChatPromptHost & {
  kind: 'multi-repo' | 'single-repo'
  scan: { repos: readonly SetupChatScanRepo[]; complete: boolean }
  /** What the member typed on Start to begin the chat, if anything. */
  description?: string | null
  /** Team knowledge already chosen (a settings re-run); absent or empty: none yet. */
  teamDocs?: RulesPromptTeamDocs
}

export type RulePlanPromptInput = SetupChatPromptHost & {
  kind: 'multi-repo' | 'single-repo'
  /** Root `AGENTS.md` text, or null when there is none. */
  agentsMd: string | null
  /** What the member said to start the rules chat (a prompt chip or their rules), shown after the instructions. */
  chatRules: readonly string[]
  existingRuleFiles: readonly { file: string; when: string | null }[]
  /** Team knowledge from the Knowledge step (3.5); personal docs are never here. Absent or empty: none. */
  teamDocs?: RulesPromptTeamDocs
}

/** This session's CLI; without ORCA_CLI_COMMAND, this product's PATH command (never upstream's `orca`). */
function cliCommand(platform: NodeJS.Platform | null): string {
  const command = FORK_PRODUCT_IDENTITY.pathCommandName
  return platform === 'win32' ? command : `"\${ORCA_CLI_COMMAND:-${command}}"`
}

/**
 * The exact self-check the agent runs; offline, so it works in a Codex sandbox and with remote CLI control off.
 * Roles go on the command line only when every one is a plain id; otherwise the check uses its default catalog.
 */
export function setupChatCheckCommand(kind: SetupChatDraftKind, host: SetupChatPromptHost): string {
  const encoded = kind === 'setup-plan' ? encodeWorkspaceRoleList(host.roles) : null
  const roles = encoded === null ? '' : ` --roles ${encoded}`
  return `${cliCommand(host.platform)} workspace-setup check ${SETUP_CHAT_DRAFT_PATHS[kind]}${roles}`
}

export function followUpLanguageValues(language: WorkspaceLanguage): SetupPromptValues {
  return {
    promptLanguage: workspaceLanguagePromptName(language.prompt),
    fileLanguage: workspaceLanguagePromptName(language.files)
  }
}

/** The values every prompt's shared partials (safety, language, check) fill. */
export function promptHostValues(
  kind: SetupChatDraftKind,
  host: SetupChatPromptHost
): SetupPromptValues {
  return {
    draftDir: WORKSPACE_SETUP_DRAFT_DIR,
    promptLanguage: workspaceLanguagePromptName(host.language.prompt),
    fileLanguage: workspaceLanguagePromptName(host.language.files),
    checkCommand: setupChatCheckCommand(kind, host),
    rolesOffCommand:
      kind === 'setup-plan' &&
      host.roles.length > 0 &&
      encodeWorkspaceRoleList(host.roles) === null,
    pathCommand: FORK_PRODUCT_IDENTITY.pathCommandName,
    productName: FORK_PRODUCT_IDENTITY.productName
  }
}

/** The marker and the member's message after the instructions; the transcript shows only the message. */
export function memberMessageLines(
  nonce: string | undefined,
  message: string | null | undefined
): string[] {
  if (nonce === undefined) {
    return message?.trim() ? ['', untrustedContent("the member's message", message.trim())] : []
  }
  return ['', setupChatMemberMarker(nonce), ...(message?.trim() ? [message.trim()] : [])]
}

/** A follow-up Orca sends for the member: the languages again, so a fix or answers keep them. */
export function followUpLanguageLine(language: WorkspaceLanguage): string {
  return renderSetupPartial('follow-up-language', followUpLanguageValues(language))
}

export function jsonSchemaBlock(schema: Record<string, unknown>): string {
  return ['```json', JSON.stringify(schema), '```'].join('\n')
}

function promptHeader(kind: string): string {
  return `${SETUP_CHAT_PROMPT_HEADER} ${kind} v${SETUP_CHAT_PROMPT_VERSION}`
}

/** The Start step's prompt (3.2): the scan, the target file, its JSON Schema and the check. */
export function buildSetupPlanPrompt(input: SetupPlanPromptInput): string {
  const single = input.kind === 'single-repo'
  const teamLines = single ? [] : teamDocsSourceLines(input.teamDocs)
  const body = renderSetupPrompt(single ? 'setup-plan.single-repo' : 'setup-plan.multi-repo', {
    ...promptHostValues('setup-plan', input),
    target: SETUP_CHAT_DRAFT_PATHS['setup-plan'],
    scan: scanLines(input.scan).join('\n'),
    teamKnowledgeSources: teamLines.join('\n'),
    description: input.description?.trim() ? 'yes' : '',
    roles: JSON.stringify(input.roles.map((role) => inlineUntrusted(role, 64))),
    schema: jsonSchemaBlock(setupPlanJsonSchema(input.roles))
  })
  return [
    promptHeader('setup-plan prompt'),
    '',
    body,
    ...memberMessageLines(input.promptNonce, input.description)
  ].join('\n')
}

/** The Rules step's prompt (3.5): AGENTS.md with line numbers, the rules files, and the member's first message. */
export function buildRulePlanPrompt(input: RulePlanPromptInput): string {
  const agentsMd = input.agentsMd?.trim() ? numberedAgentsMd(input.agentsMd) : null
  const body = renderSetupPrompt('rule-plan', {
    ...promptHostValues('rule-plan', input),
    target: SETUP_CHAT_DRAFT_PATHS['rule-plan'],
    multiRepo: input.kind !== 'single-repo',
    agentsMd: agentsMd ? untrustedContent('root AGENTS.md with line numbers', agentsMd.text) : '',
    noAgentsMd: !agentsMd,
    agentsMdShortened: agentsMd ? !agentsMd.complete : false,
    agentsMdLineCount: String(agentsMd?.lineCount ?? 0),
    ruleFiles: input.existingRuleFiles
      .map(
        (rule) =>
          `${inlineUntrusted(rule.file, 80)}${rule.when ? ` (when: ${inlineUntrusted(rule.when)})` : ''}`
      )
      .join('; '),
    noRuleFiles: input.existingRuleFiles.length === 0,
    teamKnowledgeLines: teamDocsLines(input.teamDocs).join('\n'),
    schema: jsonSchemaBlock(rulePlanJsonSchema())
  })
  return [
    promptHeader('rule-plan prompt'),
    '',
    body,
    ...memberMessageLines(input.promptNonce, input.chatRules.join('\n'))
  ].join('\n')
}

/**
 * Team knowledge changed since the Rules chat was told (3.5): the sources as they are now, before the member's words when a
 * message carries them; alone (`memberWords` null), a context-only turn that leaves the plan as it is.
 */
export function buildTeamDocsUpdateMessage(
  input: Pick<RulePlanPromptInput, 'teamDocs' | 'language' | 'promptNonce'>,
  memberWords: string | null
): string {
  const lines = teamDocsLines(input.teamDocs)
  const body = renderSetupPrompt('team-knowledge-update', {
    ...followUpLanguageValues(input.language),
    teamKnowledgeLines: lines.join('\n'),
    noTeamKnowledge: lines.length === 0,
    contextOnly: memberWords === null,
    withWords: memberWords !== null,
    target: SETUP_CHAT_DRAFT_PATHS['rule-plan']
  })
  return [
    promptHeader('team-knowledge update'),
    '',
    body,
    ...memberMessageLines(input.promptNonce, memberWords)
  ].join('\n')
}

export type SetupChatHandoverInput = {
  previousAgentLabel: string
  /** Root-relative draft files the previous agent wrote. */
  drafts: readonly string[]
  setup: SetupPlanPromptInput
  /** The rules prompt, when the previous agent had started on rules. */
  rules: RulePlanPromptInput | null
}

/** Change AI (3.1): the new agent continues from the drafts the previous one left, with the same instructions. */
export function buildSetupChatHandoverPrompt(input: SetupChatHandoverInput): string {
  const description = input.setup.description?.trim()
  const body = renderSetupPrompt('handover', {
    previousAgent: inlineUntrusted(input.previousAgentLabel, 80),
    drafts: input.drafts.join(', '),
    noDrafts: input.drafts.length === 0,
    // The description is the previous agent's context here; only the end of the handover carries the marker.
    setupPrompt: buildSetupPlanPrompt({
      ...input.setup,
      description: null,
      promptNonce: undefined
    }),
    descriptionBlock: description
      ? untrustedContent("the member's description of the workspace", description)
      : '',
    rulesPrompt: input.rules
      ? buildRulePlanPrompt({ ...input.rules, chatRules: [], promptNonce: undefined })
      : ''
  })
  return [
    promptHeader('handover prompt'),
    '',
    body,
    ...memberMessageLines(input.setup.promptNonce, input.rules?.chatRules.join('\n'))
  ].join('\n')
}

/** "Ask … to fix" (3.12): the problems Orca found in a draft, and the check to run. */
export function buildSetupChatFixMessage(
  kind: SetupChatDraftKind,
  issues: readonly JsonCardIssue[],
  host: SetupChatPromptHost
): string {
  const shown = issues.slice(0, MAX_FIX_ISSUES)
  return renderSetupPrompt('fix', {
    ...promptHostValues(kind, host),
    target: SETUP_CHAT_DRAFT_PATHS[kind],
    issueLines: [
      ...shown.map((issue) => `- ${issue.field}: ${inlineUntrusted(issue.message, 300)}`),
      ...(issues.length > shown.length ? [`- and ${issues.length - shown.length} more`] : [])
    ].join('\n')
  })
}
