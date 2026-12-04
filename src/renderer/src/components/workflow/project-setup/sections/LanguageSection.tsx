import type React from 'react'
import { useId } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import {
  DEFAULT_WORKSPACE_FILE_LANGUAGE,
  SAME_AS_PROMPT_LANGUAGE,
  WORKSPACE_LANGUAGE_OPTIONS,
  workspaceLanguageNativeName,
  type WorkspaceLanguage
} from '../../../../../../shared/workspace-kit/workspace-language'
import { workspaceSetupLanguage } from './workspace-setup-language'
import { FORK_PRODUCT_IDENTITY } from '../../../../../../shared/app-lifecycle/identity/fork-product-identity'

function optionsWith(tag: string): { tag: string; name: string }[] {
  const options: { tag: string; name: string }[] = [...WORKSPACE_LANGUAGE_OPTIONS]
  return options.some((option) => option.tag === tag)
    ? options
    : [...options, { tag, name: workspaceLanguageNativeName(tag) }]
}

export function languageLeadText(t: ReturnType<typeof useTranslate>, agentLabel: string): string {
  return t(
    'workflow.setup.language.lead',
    'The language you prompt {{agent}} in, and the language it writes workspace files in. {{product}}’s own headings in those files stay in English.',
    { agent: agentLabel, product: FORK_PRODUCT_IDENTITY.productName }
  )
}

/**
 * 3.2 Language: first on Start (multi-repo) and on Repository (single-repo), and in the settings page's Agent group.
 * Prompt language is what the member types and the agent answers in; File language is what the agent writes.
 */
export function LanguageSection({
  draft,
  onEdit,
  agentLabel,
  framed = true,
  hideHeading = false
}: {
  draft: Pick<WorkspaceSetupDraft, 'language'>
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  agentLabel: string
  /** False inside a settings group, which draws its own card. */
  framed?: boolean
  /** The caller draws the title and lead above the card (settings page). */
  hideHeading?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const promptId = useId()
  const filesId = useId()
  const language = workspaceSetupLanguage(draft)
  const languageLead = languageLeadText(t, agentLabel)
  const set = (patch: Partial<WorkspaceLanguage>): void =>
    onEdit({ kind: 'language', language: { ...language, ...patch } })
  return (
    <section
      className={cn(
        'flex flex-col gap-3',
        framed ? 'rounded-lg border border-border px-4 py-3' : ''
      )}
      data-setup-language
    >
      {hideHeading ? null : (
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-medium">{t('workflow.setup.language.title', 'Language')}</h3>
          <p className="text-xs text-muted-foreground">{languageLead}</p>
        </div>
      )}
      <div className="grid gap-3 @2xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor={promptId} className="text-xs font-medium">
            {t('workflow.setup.language.prompt', 'Prompt language')}
          </label>
          <Select value={language.prompt} onValueChange={(prompt) => set({ prompt })}>
            <SelectTrigger id={promptId} size="sm" className="w-full" data-setup-language-prompt>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {optionsWith(language.prompt).map((option) => (
                <SelectItem key={option.tag} value={option.tag}>
                  {option.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {t(
              'workflow.setup.language.promptHint',
              'The language you type in. {{agent}} replies and asks questions in it too.',
              { agent: agentLabel }
            )}
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor={filesId} className="text-xs font-medium">
            {t('workflow.setup.language.files', 'File language')}
          </label>
          <Select value={language.files} onValueChange={(files) => set({ files })}>
            <SelectTrigger id={filesId} size="sm" className="w-full" data-setup-language-files>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {optionsWith(language.files === SAME_AS_PROMPT_LANGUAGE ? 'en' : language.files).map(
                (option) => (
                  <SelectItem key={option.tag} value={option.tag}>
                    {option.tag === DEFAULT_WORKSPACE_FILE_LANGUAGE
                      ? t('workflow.setup.language.englishRecommended', 'English (recommended)')
                      : option.name}
                  </SelectItem>
                )
              )}
              <SelectItem value={SAME_AS_PROMPT_LANGUAGE}>
                {t('workflow.setup.language.sameAsPrompt', 'Same as prompt')}
              </SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {t(
              'workflow.setup.language.filesHint',
              'Rules, “when” lines, doc notes, and later stories and plans in .personal-docs/.'
            )}
          </p>
        </div>
      </div>
    </section>
  )
}
