import { useEffect, useMemo, useRef, useState } from 'react'
import {
  changedSettingsTopics,
  firstTopicIn,
  problemSettingsTopics,
  type SettingsTopic
} from './settings-topic-tabs'
import { openSettingsTopic, useOpenSettingsTopic } from './settings-topic-memory'
import type { SettingsModel } from './use-settings-model'

const NO_TOPICS: ReadonlySet<SettingsTopic> = new Set()

export type SettingsTopics = {
  topic: SettingsTopic
  open: (topic: SettingsTopic) => void
  changed: ReadonlySet<SettingsTopic>
  /** Topics with a problem, shown once Apply changes was refused for them (D19). */
  problems: ReadonlySet<SettingsTopic>
  /** Bumped when a refused Apply opened a topic: its first invalid field takes focus. */
  focusRequest: number
}

/** The open topic of this workspace's settings page, and which topics hold changes or problems. */
export function useSettingsTopics(workspaceKey: string, model: SettingsModel): SettingsTopics {
  const topic = useOpenSettingsTopic(workspaceKey)
  const changed = useMemo(() => changedSettingsTopics(model.changes), [model.changes])
  const problemTopics = useMemo(() => problemSettingsTopics(model.problems), [model.problems])
  const problems = model.showErrors ? problemTopics : NO_TOPICS
  const [focusRequest, setFocusRequest] = useState(0)
  const seenAttempt = useRef(model.attempt)
  const firstProblem = firstTopicIn(problems)
  const latestFirstProblem = useRef(firstProblem)
  useEffect(() => {
    latestFirstProblem.current = firstProblem
  })
  useEffect(() => {
    if (seenAttempt.current === model.attempt) {
      return
    }
    seenAttempt.current = model.attempt
    const target = latestFirstProblem.current
    if (target) {
      openSettingsTopic(workspaceKey, target)
      setFocusRequest((value) => value + 1)
    }
  }, [model.attempt, workspaceKey])
  return {
    topic,
    open: (next) => openSettingsTopic(workspaceKey, next),
    changed,
    problems,
    focusRequest
  }
}
