import type React from 'react'
import { useId, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Input } from '@/components/ui/input'
import { useAppStore } from '@/store'
import type { WorkspaceSetupChatAnswers } from '../../../../../../shared/workflow/workspace-setup-session'
import type { SetupPlanAnswer } from '../../../../../../shared/workspace-kit/setup-chat-answer-messages'
import {
  editSetupAnswers,
  sendSetupAnswers,
  setupAnswersFor
} from '../setup-session/workspace-setup-chat-answers'
import type { WorkspaceSetupReviewExpected } from '../setup-session/workspace-setup-chat-review'
import { SendAnswersRow } from './SendAnswersRow'
import { capitalizeSentenceStarts } from '../setup-copy-sentences'

/** Answer ids are positions: a rewritten plan is another draft (its own key), never a renumbered one. */
export function setupQuestionId(index: number): string {
  return `q${index + 1}`
}

/** The setup plan's answers record key: one per plan revision of this setup's launch. */
export function setupAnswersKey(setupId: string, launchId: string, signature: string): string {
  return `setup-plan:${setupId}:${launchId}:${signature}`
}

function deliveredIds(draft: WorkspaceSetupChatAnswers): ReadonlySet<string> {
  return new Set(draft.delivered ?? [])
}

/** How many of the plan's questions the agent has not received an answer to yet. */
export function useOpenSetupQuestions(
  workspaceKey: string,
  draftKey: string | null,
  questions: readonly string[]
): number {
  const record = useAppStore(
    (state) => state.workspaceSetupByWorkspace[workspaceKey]?.setupAnswers ?? null
  )
  if (!draftKey) {
    return 0
  }
  const delivered = deliveredIds(setupAnswersFor(record, draftKey))
  return questions.filter((_, index) => !delivered.has(setupQuestionId(index))).length
}

/**
 * The setup plan's open questions (3.2), each with the member's own answer. Send answers posts the answered ones not
 * sent yet in one message, for exactly the plan revision on screen; the agent rewrites the plan. Each question is
 * delivered once; the others stay open. The draft and its send state live in the setup session under `draftKey`, as
 * the Rules step's answers do: they survive a step change, Finish later and a restart.
 */
export function SetupPlanQuestions({
  workspaceKey,
  draftKey,
  expected,
  questions,
  agentLabel,
  onPlanChanged
}: {
  workspaceKey: string
  draftKey: string
  /** The plan revision the questions came from. */
  expected: WorkspaceSetupReviewExpected
  questions: readonly string[]
  agentLabel: string
  /** True: the agent rewrote the plan before the answers went out, so nothing was sent; false: a new send began. */
  onPlanChanged: (changed: boolean) => void
}): React.JSX.Element {
  const t = useTranslate()
  const headingId = useId()
  const errorId = useId()
  const record = useAppStore(
    (state) => state.workspaceSetupByWorkspace[workspaceKey]?.setupAnswers ?? null
  )
  const draft = setupAnswersFor(record, draftKey)
  const delivered = deliveredIds(draft)
  const sending = draft.state === 'sending'
  const open = questions.flatMap((question, index) =>
    delivered.has(setupQuestionId(index)) ? [] : [{ question, id: setupQuestionId(index) }]
  )
  const [error, setError] = useState<string | null>(null)
  const submit = (): void => {
    if (sending) {
      return
    }
    const batch = open.flatMap(({ question, id }) => {
      const answer = draft.others[id]?.trim() ?? ''
      return answer ? [{ id, answer: { question, answer } satisfies SetupPlanAnswer }] : []
    })
    if (batch.length === 0) {
      setError(t('workflow.setup.chat.answerFirst', 'Type at least one answer first.'))
      return
    }
    setError(null)
    onPlanChanged(false)
    void sendSetupAnswers(
      workspaceKey,
      'setupAnswers',
      draftKey,
      { kind: 'plan-answers', answers: batch.map((entry) => entry.answer) },
      { kind: 'setup-plan', expected, batch: batch.map((entry) => entry.id) }
    ).then((outcome) => {
      if (outcome === 'plan-changed') {
        onPlanChanged(true)
      }
    })
  }
  return (
    <section className="flex flex-col gap-2" aria-labelledby={headingId} data-setup-plan-questions>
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
        {questions.map((question, index) => {
          const id = setupQuestionId(index)
          const done = delivered.has(id)
          return (
            <li
              key={id}
              className="flex flex-col gap-2 px-3 py-2.5"
              data-setup-plan-question={id}
              data-delivered={done ? '' : undefined}
            >
              <label htmlFor={`${headingId}-${id}`} className="text-sm">
                <span className="text-muted-foreground">{`${index + 1}. `}</span>
                {question}
              </label>
              <div className="flex items-center gap-2">
                <Input
                  id={`${headingId}-${id}`}
                  disabled={done || sending}
                  value={draft.others[id] ?? ''}
                  maxLength={400}
                  placeholder={t('workflow.setup.chat.answerPlaceholder', 'Your answer')}
                  aria-invalid={error && !done ? true : undefined}
                  aria-describedby={error && !done ? errorId : undefined}
                  onChange={(event) => {
                    setError(null)
                    editSetupAnswers(workspaceKey, 'setupAnswers', draftKey, {
                      others: { ...draft.others, [id]: event.target.value }
                    })
                  }}
                  onKeyDown={(event) => {
                    // Enter here sends the answers, not the wizard's Continue.
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                      event.preventDefault()
                      submit()
                    }
                  }}
                />
                {done ? (
                  <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                    <CheckCircle2 className="size-3.5" aria-hidden />
                    {t('workflow.setup.chat.answerDelivered', 'Sent')}
                  </span>
                ) : null}
              </div>
            </li>
          )
        })}
      </ol>
      <SendAnswersRow
        state={draft.state}
        canSend={!sending && open.length > 0}
        error={error}
        errorId={errorId}
        sentText={
          open.length > 0
            ? capitalizeSentenceStarts(
                t(
                  'workflow.setup.chat.answersSentSome',
                  'Sent. {{agent}} updates the plan; the questions left can go out too.',
                  { agent: agentLabel }
                )
              )
            : capitalizeSentenceStarts(
                t(
                  'workflow.setup.chat.answersSentPlan',
                  'Sent. {{agent}} updates the plan; review it when it is ready.',
                  { agent: agentLabel }
                )
              )
        }
        agentLabel={agentLabel}
        onSend={submit}
      />
    </section>
  )
}
