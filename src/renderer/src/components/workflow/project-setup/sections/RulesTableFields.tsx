import { useEffect, useState } from 'react'
import { setRulesEditorDirty } from './rules-pane-editing'

const HIGHLIGHT_MS = 4000

/**
 * A Rules pane field's text: follows the saved value, except while the member has unsaved text (a merge never
 * resets it); the unsaved state holds rule plan merges (rules-pane-editing).
 */
export function useRulesFieldText(
  value: string,
  dirtyKey: string
): { text: string; setText: (text: string) => void; reset: () => void } {
  const [state, setState] = useState({ base: value, text: value })
  let current = state
  if (state.base !== value) {
    current = { base: value, text: state.text === state.base ? value : state.text }
    setState(current)
  }
  const dirty = current.text !== current.base
  useEffect(() => {
    setRulesEditorDirty(dirtyKey, dirty)
  }, [dirtyKey, dirty])
  useEffect(() => () => setRulesEditorDirty(dirtyKey, false), [dirtyKey])
  return {
    text: current.text,
    setText: (text) => setState((previous) => ({ ...previous, text })),
    reset: () => setState((previous) => ({ ...previous, text: previous.base }))
  }
}

/** Ids the last merge added or moved, for HIGHLIGHT_MS after it. */
export function useFreshIds(
  highlights: { ids: string[]; at: number } | null | undefined
): Set<string> {
  const [now, setNow] = useState(() => Date.now())
  const until = highlights ? highlights.at + HIGHLIGHT_MS : 0
  useEffect(() => {
    const left = until - Date.now()
    if (left <= 0) {
      return
    }
    setNow(Date.now())
    const timer = setTimeout(() => setNow(Date.now()), left)
    return () => clearTimeout(timer)
  }, [until])
  return highlights && now < until ? new Set(highlights.ids) : new Set()
}
