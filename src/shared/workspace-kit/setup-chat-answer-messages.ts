// What Orca sends for the member's answers (3.2 setup plan, 3.5 rule plan): exact text, then the languages again.
import { inlineUntrusted, untrustedContent } from '../quoted-text-fence'
import { followUpLanguageLine, SETUP_CHAT_DRAFT_PATHS } from './setup-chat-prompts'
import type { WorkspaceLanguage } from './workspace-language'

export type SetupChatAnswer = {
  questionId: string
  /** The chosen option id, or null for a free-text answer only. */
  optionId: string | null
  optionLabel?: string
  other?: string
}

export type SetupPlanAnswer = { question: string; answer: string }

/** Send answers (3.2): the setup plan's open questions with the member's answers, in one message. */
export function buildSetupPlanAnswersMessage(
  answers: readonly SetupPlanAnswer[],
  language: WorkspaceLanguage
): string {
  return [
    // Exact text both ways: JSON in a fence keeps brackets, quotes and newlines as the member wrote them.
    untrustedContent(
      'the member’s answers to the setup-plan open questions (JSON)',
      JSON.stringify(answers, null, 2)
    ),
    `Update ${SETUP_CHAT_DRAFT_PATHS['setup-plan']} with these answers, drop the questions they settle from \`openQuestions\`, run the check again, and end your turn.`,
    followUpLanguageLine(language)
  ].join('\n')
}

/** Send answers (3.5): every answer in one message, so the agent rewrites the rule plan once. */
export function buildSetupChatAnswersMessage(
  language: WorkspaceLanguage,
  answers: readonly SetupChatAnswer[],
  newRules: readonly string[] = [],
  /** Queued rules sent again after an unconfirmed send: the agent must not add them twice. */
  batchId?: string
): string {
  const lines = answers.map((answer) => {
    const choice = answer.optionId
      ? `${answer.optionId}${answer.optionLabel ? ` (${inlineUntrusted(answer.optionLabel, 80)})` : ''}`
      : 'other'
    const other = answer.other?.trim() ? `: "${inlineUntrusted(answer.other, 400)}"` : ''
    return `- ${answer.questionId} = ${choice}${other}`
  })
  return [
    ...(lines.length > 0 ? ['Answers to the rule-plan questions:', ...lines] : []),
    ...(newRules.length > 0
      ? ['New rules from the member:', ...newRules.map((rule) => `- ${inlineUntrusted(rule, 400)}`)]
      : []),
    ...(batchId && newRules.length > 0
      ? [
          `These rules are batch ${batchId}; it may arrive more than once. If the rule plan already holds them, keep it as it is.`
        ]
      : []),
    `Update ${SETUP_CHAT_DRAFT_PATHS['rule-plan']}, run the check again, and end your turn.`,
    followUpLanguageLine(language)
  ].join('\n')
}
