import type React from 'react'
import type { WizardPrimaryAction } from './WizardFooter'

/** Only these handle Enter themselves; anywhere else in the step, Enter runs the primary button (3.10). */
const OWN_ENTER =
  'button, a, textarea, select, [role="combobox"], [role="radio"], [role="switch"], [role="option"], [role="menuitem"], [contenteditable="true"]'

/**
 * 3.10 keys: Esc is Finish later (Run in background while Apply runs), Enter runs the primary button. Portaled
 * popovers and dialogs bubble here through React; only keys from the wizard's own DOM count.
 */
export function wizardKeyDownHandler({
  onEscape,
  primary
}: {
  onEscape: () => void
  primary: WizardPrimaryAction
}): (event: React.KeyboardEvent<HTMLElement>) => void {
  return (event) => {
    const target = event.target
    if (
      event.defaultPrevented ||
      !(target instanceof HTMLElement) ||
      !event.currentTarget.contains(target)
    ) {
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      onEscape()
      return
    }
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.altKey &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.nativeEvent.isComposing &&
      !target.closest(OWN_ENTER) &&
      primary &&
      !primary.busy
    ) {
      event.preventDefault()
      primary.run()
    }
  }
}
