// Project Setup's launch prompt (add-workspace spec 3.2): Orca's instructions fold to one line; the member's words show.
import { useId } from 'react'
import { ChevronRight } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { FORK_PRODUCT_IDENTITY } from '../../../../../../shared/app-lifecycle/identity/fork-product-identity'
import { useNativeChatDisclosure } from '../disclosure/native-chat-disclosure-store'

export function NativeChatSetupPromptFold({
  messageId,
  instructions
}: {
  messageId: string
  instructions: string
}): React.JSX.Element {
  const t = useTranslate()
  const disclosure = useNativeChatDisclosure(`setup-prompt:${messageId}`, false)
  const bodyId = useId()
  return (
    <div className="flex min-w-0 flex-col gap-1" data-native-chat-setup-prompt>
      <button
        type="button"
        className="flex items-center gap-1 self-start rounded-sm text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-expanded={disclosure.open}
        aria-controls={bodyId}
        onClick={() => disclosure.setOpen(!disclosure.open)}
      >
        {t('components.native-chat.setupPrompt.label', '{{product}} setup instructions', {
          product: FORK_PRODUCT_IDENTITY.productName
        })}
        <ChevronRight
          className={cn('size-3 transition-transform', disclosure.open ? 'rotate-90' : '')}
          aria-hidden
        />
      </button>
      {disclosure.open ? (
        <pre
          id={bodyId}
          className="max-h-72 overflow-auto whitespace-pre-wrap break-words font-mono text-chat-code text-muted-foreground scrollbar-sleek"
        >
          {instructions}
        </pre>
      ) : null}
    </div>
  )
}
