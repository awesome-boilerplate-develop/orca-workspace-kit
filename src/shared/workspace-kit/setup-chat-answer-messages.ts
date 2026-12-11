// What Orca sends for the member's answers (3.2 setup plan, 3.5 rule plan): exact text, then the languages again.
import { inlineUntrusted, untrustedContent } from '../quoted-text-fence'
import { followUpLanguageValues, SETUP_CHAT_DRAFT_PATHS } from './setup-chat-prompts'
import { renderSetupPrompt } from './setup-prompt-registry'
import type { WorkspaceLanguage } from './workspace-language'

export type SetupChatAnswer = {
  questionId: string
  /** The chosen option id, or null for a free-text answer only. */
  optionId: string | null
  optionLabel?: string
  other?: string
}

export type SetupPlanAnswer = { question: string; answer: string }

/** Values the rule-answers half of the answers template reads, unused by the setup-plan message. */
const NO_RULE_ANSWER_VALUES = {
  answerLines: '',
  newRules: '',
  batchId: '',
  rulePlanPath: ''
}

/** Send answers (3.2): the setup plan's open questions with the member's answers, in one message. */
export function buildSetupPlanAnswersMessage(
  answers: readonly SetupPlanAnswer[],
  language: WorkspaceLanguage
): string {
  return renderSetupPrompt('answers', {
    ...followUpLanguageValues(language),
    planAnswers: true,
    ruleAnswers: false,
    // Exact text both ways: JSON in a fence keeps brackets, quotes and newlines as the member wrote them.
    answersBlock: untrustedContent(
      'the member’s answers to the setup-plan open questions (JSON)',
      JSON.stringify(answers, null, 2)
    ),
    setupPlanPath: SETUP_CHAT_DRAFT_PATHS['setup-plan'],
    ...NO_RULE_ANSWER_VALUES
  })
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
  return renderSetupPrompt('answers', {
    ...followUpLanguageValues(language),
    planAnswers: false,
    ruleAnswers: true,
    answerLines: lines.join('\n'),
    newRules: newRules.map((rule) => `- ${inlineUntrusted(rule, 400)}`).join('\n'),
    batchId: newRules.length > 0 ? (batchId ?? '') : '',
    rulePlanPath: SETUP_CHAT_DRAFT_PATHS['rule-plan'],
    answersBlock: '',
    setupPlanPath: ''
  })
}
