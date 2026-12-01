import { ShortcutKeyCombo } from '@/components/ui/ShortcutKeyCombo'
import { useShortcutKeyDetails } from '@/lib/keyboard/useShortcutLabel'
import { useTranslate } from '@/i18n/use-translate'
import type { KeybindingActionId } from '../../../../../shared/keybindings/types'

function ShortcutRow({
  actionId,
  label
}: {
  actionId: KeybindingActionId
  label: string
}): React.JSX.Element | null {
  const shortcut = useShortcutKeyDetails(actionId)
  // An action the user unbound has nothing to show.
  if (shortcut.keys.length === 0) {
    return null
  }
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-3">
      <span className="text-sm text-muted-foreground">{label}</span>
      <ShortcutKeyCombo keys={shortcut.keys} doubleTap={shortcut.doubleTap} />
    </div>
  )
}

/** The workspace shortcuts of the fork UI, read from the keybinding system (rebindable in Settings). */
export function WorkspaceShortcutList(): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="mt-4 w-full max-w-xs space-y-2" data-workspace-shortcut-list="">
      <ShortcutRow
        actionId="workspaceTabs.add"
        label={t('workflow.emptyBody.shortcutAdd', 'Add workspace')}
      />
      <ShortcutRow
        actionId="workspaceTabs.next"
        label={t('workflow.emptyBody.shortcutNext', 'Next workspace')}
      />
      <ShortcutRow
        actionId="workspaceTabs.previous"
        label={t('workflow.emptyBody.shortcutPrevious', 'Previous workspace')}
      />
      <ShortcutRow
        actionId="worktree.palette"
        label={t('workflow.emptyBody.shortcutSearch', 'Search')}
      />
    </div>
  )
}
