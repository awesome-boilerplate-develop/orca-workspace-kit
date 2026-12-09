// What Aurox sends for the member's answers to the skill plan's questions (3.6b): exact text, then the languages again.
import { inlineUntrusted } from '../quoted-text-fence'
import type { SetupChatAnswer } from './setup-chat-answer-messages'
import { followUpLanguageLine, SETUP_CHAT_DRAFT_PATHS } from './setup-chat-prompts'
import type { WorkspaceLanguage } from './workspace-language'

export function buildSkillAnswersMessage(
  language: WorkspaceLanguage,
  answers: readonly SetupChatAnswer[]
): string {
  const lines = answers.map((answer) => {
    const choice = answer.optionId
      ? `${answer.optionId}${answer.optionLabel ? ` (${inlineUntrusted(answer.optionLabel, 80)})` : ''}`
      : 'other'
    const other = answer.other?.trim() ? `: "${inlineUntrusted(answer.other, 400)}"` : ''
    return `- ${answer.questionId} = ${choice}${other}`
  })
  return [
    'Answers to the skill-plan questions:',
    ...lines,
    `Update ${SETUP_CHAT_DRAFT_PATHS['skill-plan']}, run the check again, and end your turn.`,
    followUpLanguageLine(language)
  ].join('\n')
}
