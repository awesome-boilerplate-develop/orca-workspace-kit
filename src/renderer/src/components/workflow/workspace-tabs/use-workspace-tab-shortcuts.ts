import { useEffect } from 'react'
import { useAppStore } from '@/store'
import { addAppKeyListener, removeAppKeyListener } from '@/lib/keyboard/app-keyboard-router'
import { getShortcutPlatform } from '@/lib/keyboard/shortcut-platform'
import { isImeOwnedKeyboardEvent } from '@/lib/text-input/ime/ime-composition-keyboard-event'
import { getKeybindingContext } from '@/lib/app-commands/app-command-handlers'
import { keybindingMatchesAction } from '../../../../../shared/keybindings/matching'
import {
  shortcutProducesText,
  textInputOwnsComposition
} from '../../../../../shared/keybindings/text-input-shortcut-policy'
import { isEditableTarget } from '@/lib/text-input/focus/editable-target'
import { cycleWorkspaceTab } from './workspace-tab-activation'
import { startAddWorkspace } from './add-workspace-from-folder'

/** Add, next and previous workspace tab through Orca's keybindings (rebindable in Settings, per platform). */
export function useWorkspaceTabShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || isImeOwnedKeyboardEvent(event)) {
        return
      }
      const state = useAppStore.getState()
      // An open modal dialog (Close confirm, Add workspace) owns the keyboard; sheets and drawers do not.
      if (
        state.activeModal !== 'none' ||
        document.querySelector('[data-slot="dialog-content"][data-state="open"]')
      ) {
        return
      }
      const platform = getShortcutPlatform()
      const options = {
        context: getKeybindingContext(event.target),
        terminalShortcutPolicy: state.settings?.terminalShortcutPolicy
      }
      const matches = (
        id: 'workspaceTabs.add' | 'workspaceTabs.next' | 'workspaceTabs.previous'
      ): boolean => keybindingMatchesAction(id, event, platform, state.keybindings, options)
      const action = matches('workspaceTabs.add')
        ? 'add'
        : matches('workspaceTabs.next')
          ? 1
          : matches('workspaceTabs.previous')
            ? -1
            : null
      // A rebound chord that types a character types it in a text field.
      if (
        action === null ||
        textInputOwnsComposition(event) ||
        (shortcutProducesText(event, platform) && isEditableTarget(event.target))
      ) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      if (event.repeat) {
        return
      }
      if (action === 'add') {
        startAddWorkspace()
      } else {
        cycleWorkspaceTab(action)
      }
    }
    addAppKeyListener('keydown', onKeyDown)
    return () => removeAppKeyListener('keydown', onKeyDown)
  }, [])
}
