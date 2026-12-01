import { FolderPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import logo from '../../../../../../resources/logo.svg'
import { FORK_PRODUCT_IDENTITY } from '../../../../../shared/app-lifecycle/identity/fork-product-identity'
import { startAddWorkspace } from '../workspace-tabs/add-workspace-from-folder'
import { WorkspaceShortcutList } from './WorkspaceShortcutList'
import { WorkspacePrerequisites } from './WorkspacePrerequisites'

// The logo is a white glyph; masking it lets it take the foreground token in both themes.
// Quoted: an inlined SVG data URI holds characters a bare url() rejects.
const LOGO_URL = `url(${JSON.stringify(logo)})`
const LOGO_MASK: React.CSSProperties = {
  maskImage: LOGO_URL,
  WebkitMaskImage: LOGO_URL,
  maskSize: 'contain',
  WebkitMaskSize: 'contain',
  maskRepeat: 'no-repeat',
  WebkitMaskRepeat: 'no-repeat',
  maskPosition: 'center',
  WebkitMaskPosition: 'center'
}

/** State A: no workspace tabs yet. One action, the tab row's +. */
export function NoWorkspacesState(): React.JSX.Element {
  const t = useTranslate()
  return (
    <div
      className="flex flex-1 items-center justify-center p-8"
      data-workspace-empty-body="no-workspaces"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-3 text-center">
        <div className="flex size-16 items-center justify-center rounded-xl border border-border bg-card">
          <span aria-hidden className="h-7 w-11 bg-foreground" style={LOGO_MASK} />
        </div>
        <h1 className="mt-1 text-xl font-semibold text-foreground">
          {FORK_PRODUCT_IDENTITY.productName}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t(
            'workflow.emptyBody.noWorkspacesDescription',
            'A workspace is a folder with your repositories. Add one to set it up.'
          )}
        </p>
        <WorkspacePrerequisites />
        <Button className="mt-2" autoFocus onClick={startAddWorkspace}>
          <FolderPlus />
          {t('workflow.workspaceTabs.add', 'Add workspace')}
        </Button>
        <WorkspaceShortcutList />
      </div>
    </div>
  )
}
