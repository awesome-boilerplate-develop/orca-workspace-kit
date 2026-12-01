import { getIntlLocale } from '@/i18n/i18n'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import {
  defaultWorkspaceLanguage,
  resolvedWorkspaceLanguage,
  type WorkspaceLanguage
} from '../../../../../../shared/workspace-kit/workspace-language'

/** The draft's language, each field defaulting on its own (app language, English files) when it is missing. */
export function workspaceSetupLanguage(
  draft: Pick<WorkspaceSetupDraft, 'language'>
): WorkspaceLanguage {
  const defaults = defaultWorkspaceLanguage(getIntlLocale())
  return {
    prompt: draft.language?.prompt ?? defaults.prompt,
    files: draft.language?.files ?? defaults.files
  }
}

/** The tags the agent uses: File language "Same as prompt" resolved. */
export function workspaceSetupResolvedLanguage(
  draft: Pick<WorkspaceSetupDraft, 'language'>
): WorkspaceLanguage {
  return resolvedWorkspaceLanguage(workspaceSetupLanguage(draft))
}
