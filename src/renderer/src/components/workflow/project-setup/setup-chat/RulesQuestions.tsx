import type React from 'react'
import { useId, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { RulePlan } from '../../../../../../shared/workspace-kit/rule-plan-schema'
import type { SetupChatAnswer } from '../../../../../../shared/workspace-kit/setup-chat-prompts'
import { useAppStore } from '@/store'
import {
  answersEditable,
  editSetupAnswers,
  sendSetupAnswers,
  setupAnswersFor
} from '../setup-session/workspace-setup-chat-answers'
import type { WorkspaceSetupReviewExpected } from '../setup-session/workspace-setup-chat-review'
import { planChangedText, SendAnswersRow } from './SendAnswersRow'

type Question = NonNullable<RulePlan['questions']>[number]

function QuestionField({
  index,
  question,
  choice,
  other,
  disabled,
  errorId,
  onChoose,
  onOther,
  onSubmit
}: {
  index: number
  question: Question
  choice: string | undefined
  other: string
  disabled: boolean
  /** The answers' error, when there is one: the fields it is about point at it (3.10). */
  errorId: string | null
  onChoose: (optionId: string | undefined) => void
  onOther: (text: string) => void
  onSubmit: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const labelId = useId()
  return (
    <li className="flex flex-col gap-2 px-4 py-3" data-setup-question={question.id}>
      <p id={labelId} className="text-sm">
        <span className="text-muted-foreground">{`${index + 1}. `}</span>
        {question.text}
      </p>
      <ToggleGroup
        type="single"
        variant="chip"
        size="xs"
        spacing={1}
        className="flex-wrap justify-start"
        aria-labelledby={labelId}
        disabled={disabled}
        value={choice ?? ''}
        onValueChange={(value) => onChoose(value === '' ? undefined : value)}
      >
        {question.options.map((option) => (
          <ToggleGroupItem
            key={option.id}
            value={option.id}
            data-recommended={option.recommended ? '' : undefined}
          >
            {option.label}
            {option.recommended ? (
              <span className="text-muted-foreground">
                {` · ${t('workflow.setup.rules.recommended', 'Recommended')}`}
              </span>
            ) : null}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {question.allowOther !== false ? (
        <Input
          disabled={disabled}
          aria-invalid={errorId ? true : undefined}
          aria-describedby={errorId ?? undefined}
          value={other}
          maxLength={400}
          placeholder={t('workflow.setup.rules.otherAnswer', 'Your own answer (optional)')}
          aria-label={t(
            'workflow.setup.rules.otherAnswerFor',
            'Your own answer to question {{index}}',
            {
              index: index + 1
            }
          )}
          onChange={(event) => onOther(event.target.value)}
          onKeyDown={(event) => {
            // Enter here sends the answers, not the wizard's Continue.
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault()
              onSubmit()
            }
          }}
        />
      ) : null}
    </li>
  )
}

/**
 * The rule plan's questions (3.5, spike 5): each a `ToggleGroup` of the agent's options with the recommended one
 * marked, plus the member's own words. One Send answers posts every answer in one message; the agent rewrites the
 * rule plan, and the member's Review rule plan takes it into the table. The draft and its send state live in the
 * setup session under `draftKey` (setup, launch, plan signature): they survive a step change, Finish later and a
 * restart, and answers being sent or already sent cannot be sent again by navigating away and back.
 */
export function RulesQuestions({
  workspaceKey,
  draftKey,
  expected,
  questions,
  agentLabel
}: {
  workspaceKey: string
  draftKey: string
  /** The rule plan revision the questions came from: answers go out only for it. */
  expected: WorkspaceSetupReviewExpected
  questions: readonly Question[]
  agentLabel: string
}): React.JSX.Element {
  const t = useTranslate()
  const headingId = useId()
  const errorId = useId()
  const record = useAppStore(
    (state) => state.workspaceSetupByWorkspace[workspaceKey]?.ruleAnswers ?? null
  )
  const draft = setupAnswersFor(record, draftKey)
  const { choices, others } = draft
  const state = draft.state
  const editable = answersEditable(state)
  const [error, setError] = useState<string | null>(null)
  const setChoice = (questionId: string, optionId: string | undefined): void => {
    const next = { ...choices }
    if (optionId) {
      next[questionId] = optionId
    } else {
      delete next[questionId]
    }
    editSetupAnswers(workspaceKey, 'ruleAnswers', draftKey, { choices: next })
  }
  const answers = (): SetupChatAnswer[] =>
    questions.flatMap((question) => {
      const optionId = choices[question.id]
      const other = others[question.id]?.trim() ?? ''
      if (!optionId && other === '') {
        return []
      }
      const option = question.options.find((entry) => entry.id === optionId)
      return [
        {
          questionId: question.id,
          optionId: option ? option.id : null,
          ...(option ? { optionLabel: option.label } : {}),
          ...(other ? { other } : {})
        }
      ]
    })
  const submit = (): void => {
    if (!editable) {
      return
    }
    const batch = answers()
    if (batch.length === 0) {
      setError(t('workflow.setup.rules.answerFirst', 'Choose or type at least one answer first.'))
      return
    }
    setError(null)
    void sendSetupAnswers(
      workspaceKey,
      'ruleAnswers',
      draftKey,
      { kind: 'answers', answers: batch },
      { kind: 'rule-plan', expected }
    ).then((outcome) => {
      if (outcome === 'plan-changed') {
        setError(planChangedText(t))
      }
    })
  }
  return (
    <section className="flex flex-col gap-2" aria-labelledby={headingId} data-setup-questions>
      <h3
        id={headingId}
        className="text-2xs font-semibold tracking-wider text-muted-foreground uppercase"
      >
        {t('workflow.setup.rules.questionsTitle', 'Questions from {{agent}}', {
          agent: agentLabel
        })}
      </h3>
      <ol
        className="divide-y divide-border rounded-lg border border-border"
        aria-describedby={error ? errorId : undefined}
      >
        {questions.map((question, index) => (
          <QuestionField
            key={question.id}
            index={index}
            question={question}
            choice={choices[question.id]}
            other={others[question.id] ?? ''}
            disabled={!editable}
            errorId={error ? errorId : null}
            onChoose={(optionId) => {
              setError(null)
              setChoice(question.id, optionId)
            }}
            onOther={(text) => {
              setError(null)
              editSetupAnswers(workspaceKey, 'ruleAnswers', draftKey, {
                others: { ...others, [question.id]: text }
              })
            }}
            onSubmit={submit}
          />
        ))}
      </ol>
      <SendAnswersRow
        state={state}
        canSend={editable}
        error={error}
        errorId={errorId}
        sentText={t(
          'workflow.setup.rules.answersSentReview',
          'Sent. {{agent}} updates the rule plan; review it to update the table.',
          { agent: agentLabel }
        )}
        agentLabel={agentLabel}
        onSend={submit}
      />
    </section>
  )
}
