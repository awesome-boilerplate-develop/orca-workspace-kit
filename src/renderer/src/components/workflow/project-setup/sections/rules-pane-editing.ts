// The member is editing the Rules pane (3.5): a field with focus or unsaved text. A rule plan merge waits for it, so
// it never resets what the member is typing.
const dirty = new Set<string>()
const listeners = new Set<() => void>()

export function setRulesEditorDirty(key: string, isDirty: boolean): void {
  const had = dirty.has(key)
  if (isDirty) {
    dirty.add(key)
  } else {
    dirty.delete(key)
  }
  if (had !== isDirty) {
    listeners.forEach((listener) => listener())
  }
}

export function rulesEditorBusy(): boolean {
  const active = document.activeElement
  const focused =
    (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) &&
    active.closest('[data-setup-rules-pane]') !== null
  return focused || dirty.size > 0
}

/** Calls `listener` when the member leaves a field or saves/clears unsaved text; returns the unsubscribe. */
export function onRulesEditorSettled(listener: () => void): () => void {
  listeners.add(listener)
  document.addEventListener('focusout', listener)
  return () => {
    listeners.delete(listener)
    document.removeEventListener('focusout', listener)
  }
}
