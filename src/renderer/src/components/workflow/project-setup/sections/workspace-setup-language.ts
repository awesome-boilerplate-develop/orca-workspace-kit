import { getIntlLocale } from '@/i18n/i18n'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import {
  defaultWorkspaceLanguage,
  resolvedWorkspaceLanguage,
  type WorkspaceLanguage
} from '../../../../../../shared/workspace-kit/workspace-language'

/** The draft's language, or the defaults (app language, English files) for drafts and configs without one. */
export function workspaceSetupLanguage(
  draft: Pick<WorkspaceSetupDraft, 'language'>
): WorkspaceLanguage {
  return draft.language ?? defaultWorkspaceLanguage(getIntlLocale())
}

/** The tags the agent uses: File language "Same as prompt" resolved. */
export function workspaceSetupResolvedLanguage(
  draft: Pick<WorkspaceSetupDraft, 'language'>
): WorkspaceLanguage {
  return resolvedWorkspaceLanguage(workspaceSetupLanguage(draft))
}
