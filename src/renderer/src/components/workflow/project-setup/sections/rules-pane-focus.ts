// Keeps keyboard focus on the Rules pane when a change removes or moves the control that had it.

/** Runs once React has committed the change that just happened (a timer, so it also runs in a hidden window). */
const afterRender = (run: () => void): void => {
  setTimeout(run, 0)
}

const ruleSelector = (rowId: string): string => `[data-setup-rule="${CSS.escape(rowId)}"]`

/** After a rule is added from the keyboard: focus its text, ready for the next change. */
export function focusRuleText(pane: Element | null, rowId: string): void {
  afterRender(() => {
    const field = pane?.querySelector(`${ruleSelector(rowId)} [data-setup-rule-text]`)
    if (field instanceof HTMLElement) {
      field.focus()
    }
  })
}

/** After the empty new-rule row is dropped from the keyboard: focus goes back to Add rule. */
export function focusAddRule(pane: Element | null): void {
  afterRender(() => {
    const add = pane?.querySelector('[data-setup-rules-add]')
    if (add instanceof HTMLElement) {
      add.focus()
    }
  })
}

/** After a rule moved to another group (its row is a new element): focus its file select again. */
export function focusRuleDestination(rowId: string, pane: Element | null): void {
  afterRender(() => {
    const control = pane?.querySelector(`${ruleSelector(rowId)} [data-setup-rule-destination]`)
    if (control instanceof HTMLElement) {
      control.focus()
    }
  })
}
