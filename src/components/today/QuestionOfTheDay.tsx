'use client'

import { useActionState, useCallback, useEffect, useState } from 'react'
import { addQuestion, answerQuestion } from '@/server/actions/today'
import { idle, type ActionResult } from '@/lib/action-result'
import { Panel } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { SubmitButton } from '@/components/ui/SubmitButton'
import { CharCount, Field, TextArea, TextInput } from '@/components/ui/Field'
import { limits } from '@/config/site'
import { cn } from '@/lib/cn'

export type AnswerView = {
  body: string
  authorName: string
  authorHue: number
}

/**
 * One question a day, answered separately.
 *
 * The other person's answer is not merely hidden until you have written
 * yours - it is not sent to the browser at all (see the page), so there is
 * nothing to peek at in the page source. That is the whole point of the
 * ritual: you answer honestly first, then you both get to read.
 */
export function QuestionOfTheDay({
  question,
  myAnswer,
  theirAnswer,
  partnerName,
  queuedCount,
}: {
  question: { id: string; prompt: string } | null
  myAnswer: AnswerView | null
  /** Only ever provided once you have answered. */
  theirAnswer: AnswerView | null
  partnerName: string
  queuedCount: number
}) {
  const [adding, setAdding] = useState(false)
  // Stable, so the "saved" effect inside the form does not re-fire every render.
  const closeAdding = useCallback(() => setAdding(false), [])

  if (!question) {
    return (
      <Panel label="question of the day">
        <p className="font-display text-xl lowercase text-mist-200">the queue is empty</p>
        <p className="mt-2 text-sm text-mist-400">
          these are ours to write. add one and it becomes a question tomorrow, or today if there is
          nothing else waiting.
        </p>
        <div className="mt-4">
          <AddQuestionForm onDone={closeAdding} alwaysOpen />
        </div>
      </Panel>
    )
  }

  return (
    <Panel label="question of the day">
      <h3 className="font-display text-2xl leading-snug text-balance lowercase text-mist-100 sm:text-3xl">
        {question.prompt}
      </h3>

      <div className="mt-5">
        {myAnswer ? (
          <div className="flex flex-col gap-3">
            <AnswerBubble answer={myAnswer} mine />
            {theirAnswer ? (
              <AnswerBubble answer={theirAnswer} />
            ) : (
              <p className="annotation rounded-xl border border-dashed border-night-400/60 px-4 py-3 text-mist-500">
                waiting for {partnerName}
              </p>
            )}
          </div>
        ) : (
          <AnswerForm questionId={question.id} partnerName={partnerName} />
        )}
      </div>

      <div className="mt-5 border-t border-night-400/50 pt-4">
        {adding ? (
          <AddQuestionForm onDone={closeAdding} />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="annotation text-mist-500">
              {queuedCount === 0
                ? 'nothing queued for tomorrow'
                : `${queuedCount} waiting in the queue`}
            </span>
            <Button size="sm" variant="quiet" onClick={() => setAdding(true)}>
              add a question
            </Button>
          </div>
        )}
      </div>
    </Panel>
  )
}

function AnswerForm({ questionId, partnerName }: { questionId: string; partnerName: string }) {
  const [state, formAction] = useActionState<ActionResult, FormData>(answerQuestion, idle)
  const [body, setBody] = useState('')

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="question_id" value={questionId} />
      <Field
        label="your answer"
        htmlFor="answer-body"
        hint={<CharCount value={body} max={limits.question.answer} />}
        error={state.ok === false ? state.error : null}
      >
        <TextArea
          id="answer-body"
          name="body"
          required
          maxLength={limits.question.answer}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          className="min-h-24"
          placeholder="..."
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pendingLabel="saving...">answer</SubmitButton>
        <span className="text-xs text-mist-500">
          {partnerName}&apos;s answer shows up once yours is in
        </span>
      </div>
    </form>
  )
}

function AnswerBubble({ answer, mine }: { answer: AnswerView; mine?: boolean }) {
  return (
    <figure
      className={cn(
        'paper paper-grain rounded-2xl px-4 py-3.5',
        mine ? 'rotate-[-0.3deg]' : 'rotate-[0.3deg]',
      )}
    >
      <figcaption className="annotation flex items-center gap-1.5 text-ink-faint">
        <span
          aria-hidden="true"
          className="size-2 rounded-full"
          style={{ background: `hsl(${answer.authorHue} 65% 55%)` }}
        />
        {mine ? 'you' : answer.authorName}
      </figcaption>
      <p className="mt-1.5 whitespace-pre-line text-pretty leading-relaxed text-ink-soft">
        {answer.body}
      </p>
    </figure>
  )
}

function AddQuestionForm({ onDone, alwaysOpen }: { onDone: () => void; alwaysOpen?: boolean }) {
  const [state, formAction] = useActionState<ActionResult, FormData>(addQuestion, idle)
  const [prompt, setPrompt] = useState('')

  const saved = state.ok && state.data !== undefined
  useEffect(() => {
    if (!saved) return
    setPrompt('')
    if (!alwaysOpen) onDone()
  }, [saved, alwaysOpen, onDone])

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <Field
        label="a question for us"
        htmlFor="new-question"
        error={state.ok === false ? state.error : null}
      >
        <TextInput
          id="new-question"
          name="prompt"
          required
          maxLength={limits.question.prompt}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="something you actually want to know"
        />
      </Field>
      <div className="flex items-center gap-2">
        <SubmitButton size="sm" pendingLabel="adding...">
          add it
        </SubmitButton>
        {!alwaysOpen ? (
          <Button size="sm" variant="quiet" onClick={onDone}>
            cancel
          </Button>
        ) : null}
      </div>
    </form>
  )
}
