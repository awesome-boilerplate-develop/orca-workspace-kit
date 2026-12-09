import type React from 'react'
import { useId, useState } from 'react'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import type { SkillPlan } from '../../../../../../shared/workspace-kit/skill-plan-schema'
import type { SetupChatAnswer } from '../../../../../../shared/workspace-kit/setup-chat-answer-messages'
import { capitalizeSentenceStarts } from '../setup-copy-sentences'
import { SendAnswersRow } from '../setup-chat/SendAnswersRow'
import {
  editSetupAnswers,
  sendSetupAnswers,
  setupAnswersFor
} from '../setup-session/workspace-setup-chat-answers'

type Question = NonNullable<SkillPlan['questions']>[number]

/**
 * Questions from the agent about the list (3.6b): one recommended answer each, Accept recommendations fills them all,
 * Send answers posts them for exactly the plan revision on screen. The draft lives in the setup session under `draftKey`.
 */
export function SkillsQuestions({
  workspaceKey,
  draftKey,
  expected,
  questions,
  agentLabel
}: {
  workspaceKey: string
  draftKey: string
  expected: { launchId: string; signature: string }
  questions: readonly Question[]
  agentLabel: string
}): React.JSX.Element {
  const t = useTranslate()
  const headingId = useId()
  const errorId = useId()
  const record = useAppStore(
    (state) => state.workspaceSetupByWorkspace[workspaceKey]?.skillAnswers ?? null
  )
  const draft = setupAnswersFor(record, draftKey)
  const editable = draft.state !== 'sending' && draft.state !== 'sent'
  const [error, setError] = useState<string | null>(null)
  const open = questions.filter((question) => draft.choices[question.id] === undefined)
  const choose = (choices: Record<string, string>): void => {
    setError(null)
    editSetupAnswers(workspaceKey, 'skillAnswers', draftKey, { choices })
  }
  const submit = (): void => {
    const answers: SetupChatAnswer[] = questions.flatMap((question) => {
      const optionId = draft.choices[question.id]
      const option = question.options.find((candidate) => candidate.id === optionId)
      return option
        ? [{ questionId: question.id, optionId: option.id, optionLabel: option.label }]
        : []
    })
    if (answers.length === 0) {
      setError(t('workflow.setup.skills.answerFirst', 'Choose at least one answer first.'))
      return
    }
    setError(null)
    void sendSetupAnswers(
      workspaceKey,
      'skillAnswers',
      draftKey,
      { kind: 'skill-answers', answers },
      { kind: 'skill-plan', expected }
    )
  }
  return (
    <section
      className="flex flex-col gap-2 rounded-lg border border-border px-3 py-2.5"
      aria-labelledby={headingId}
      data-setup-skill-questions={open.length}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={headingId} className="text-sm font-semibold">
          {t('workflow.setup.skills.questionsTitle', 'Questions from {{agent}} · {{count}} open', {
            agent: agentLabel,
            count: open.length
          })}
        </h3>
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={!editable}
          onClick={() =>
            choose(
              Object.fromEntries(
                questions.flatMap((question) => {
                  const recommended = question.options.find((option) => option.recommended)
                  return recommended ? [[question.id, recommended.id]] : []
                })
              )
            )
          }
        >
          {t('workflow.setup.skills.acceptRecommendations', 'Accept recommendations')}
        </Button>
      </div>
      {questions.map((question, index) => (
        <div key={question.id} className="flex flex-col gap-1">
          <p id={`${headingId}-${question.id}`} className="text-sm">
            <span className="text-muted-foreground">{`${index + 1}. `}</span>
            {question.text}
          </p>
          <RadioGroup
            value={draft.choices[question.id] ?? ''}
            disabled={!editable}
            aria-labelledby={`${headingId}-${question.id}`}
            onValueChange={(optionId) => choose({ ...draft.choices, [question.id]: optionId })}
          >
            {question.options.map((option) => (
              <label key={option.id} className="flex items-center gap-2 text-sm">
                <RadioGroupItem value={option.id} />
                <span>{option.label}</span>
                {option.recommended ? (
                  <span className="text-xs text-status-success">
                    {t('workflow.setup.skills.recommended', 'Recommended')}
                  </span>
                ) : null}
              </label>
            ))}
          </RadioGroup>
        </div>
      ))}
      <SendAnswersRow
        state={draft.state}
        canSend={editable && open.length < questions.length}
        error={error}
        errorId={errorId}
        sentText={capitalizeSentenceStarts(
          t(
            'workflow.setup.skills.answersSent',
            'Sent. {{agent}} updates the list; the rows it changes are marked ✦.',
            { agent: agentLabel }
          )
        )}
        agentLabel={agentLabel}
        onSend={submit}
      />
    </section>
  )
}
