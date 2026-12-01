import type React from 'react'
import { useEffect, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  MAX_RULE_FILE_CHARS,
  MAX_RULE_TEXT_CHARS,
  MAX_RULE_WHEN_CHARS
} from '../../../../../../shared/workflow/workspace-setup-draft'
import { ruleFileError } from '../../../../../../shared/workspace-kit/workspace-repo-folder'
import { workspaceRelativePathError } from '../../../../../../shared/workspace-kit/workspace-relative-path'
import { setRulesEditorDirty } from './rules-pane-editing'

// Edit manually's small forms (3.5): Custom file, Link to a doc and Add. Unsaved text in them holds rule plan merges.
const EXAMPLE_RULE_FILE = 'release.md'
const EXAMPLE_DOC = 'docs/README.md'
export const rulesPath = (file: string): string => `rules/${file}`

/** Unsaved text in a small form (Custom file, Link to a doc, Add) holds rule plan merges like a field does. */
function useFormDirty(key: string, dirty: boolean): void {
  useEffect(() => {
    setRulesEditorDirty(key, dirty)
  }, [key, dirty])
  useEffect(() => () => setRulesEditorDirty(key, false), [key])
}

/** Custom file in rules/…: a name (`.md` added when missing) checked as the file it becomes, and its `when` line. */
export function CustomFileForm({
  rowId,
  onSave,
  onCancel
}: {
  rowId: string
  onSave: (file: string, when: string) => void
  onCancel: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [name, setName] = useState('')
  const [when, setWhen] = useState('')
  useFormDirty(`custom-file:${rowId}`, name !== '' || when !== '')
  const file = name.trim() && !/\.md$/i.test(name.trim()) ? `${name.trim()}.md` : name.trim()
  const error = !file
    ? null
    : file.length > MAX_RULE_FILE_CHARS
      ? t(
          'workflow.setup.rules.customTooLong',
          'A rule file name holds at most {{max}} characters.',
          { max: MAX_RULE_FILE_CHARS }
        )
      : ruleFileError(file)
  return (
    <div className="flex flex-wrap items-center gap-2 pl-2" data-setup-rule-custom-file>
      <span className="font-mono text-xs text-muted-foreground">{rulesPath('')}</span>
      <Input
        value={name}
        variant="code"
        density="compact"
        className="w-40"
        placeholder={EXAMPLE_RULE_FILE}
        aria-label={t('workflow.setup.rules.fileName', 'Rule file name')}
        aria-invalid={error ? true : undefined}
        onChange={(event) => setName(event.target.value)}
        data-setup-rule-custom-name
      />
      <Input
        value={when}
        maxLength={MAX_RULE_WHEN_CHARS}
        density="compact"
        className="min-w-40 flex-1"
        placeholder={t('workflow.setup.rules.whenPlaceholder', 'When should agents open it?')}
        aria-label={t('workflow.setup.rules.customWhen', 'When agents open the new file')}
        onChange={(event) => setWhen(event.target.value)}
        data-setup-rule-custom-when
      />
      <Button
        type="button"
        size="xs"
        variant="outline"
        disabled={!file || error !== null || !when.trim()}
        onClick={() => onSave(file, when.trim())}
        data-setup-rule-custom-save
      >
        {t('workflow.setup.rules.customSave', 'Move')}
      </Button>
      <Button type="button" size="xs" variant="ghost" onClick={onCancel}>
        {t('workflow.setup.rules.customCancel', 'Cancel')}
      </Button>
      {error ? (
        <p className="w-full text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** Link to a doc: the path of a document that already exists in the workspace; nothing is copied. */
export function DocLinkForm({
  rowId,
  checkDoc,
  onSave,
  onCancel
}: {
  rowId: string
  checkDoc: (path: string) => Promise<boolean>
  onSave: (path: string) => void
  onCancel: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [path, setPath] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  useFormDirty(`doc-link:${rowId}`, path !== '')
  const save = (): void => {
    const target = path.trim().replace(/^\.\//, '')
    const invalid = workspaceRelativePathError(target)
    if (invalid) {
      setError(invalid)
      return
    }
    setChecking(true)
    void checkDoc(target)
      .then((exists) =>
        exists
          ? onSave(target)
          : setError(
              t('workflow.setup.rules.docMissing', 'No file at {{path}} in this workspace.', {
                path: target
              })
            )
      )
      .finally(() => setChecking(false))
  }
  return (
    <div className="flex flex-wrap items-center gap-2 pl-2" data-setup-rule-doc-form>
      <Input
        value={path}
        variant="code"
        density="compact"
        className="min-w-48 flex-1"
        placeholder={EXAMPLE_DOC}
        aria-label={t('workflow.setup.rules.docPath', 'Path of the doc, from the workspace root')}
        aria-invalid={error ? true : undefined}
        onChange={(event) => {
          setPath(event.target.value)
          setError(null)
        }}
        onKeyDown={(event) => event.key === 'Enter' && path.trim() !== '' && save()}
        data-setup-rule-doc-path
      />
      <Button
        type="button"
        size="xs"
        variant="outline"
        disabled={!path.trim() || checking}
        onClick={save}
        data-setup-rule-doc-save
      >
        {t('workflow.setup.rules.docSave', 'Link')}
      </Button>
      <Button type="button" size="xs" variant="ghost" onClick={onCancel}>
        {t('workflow.setup.rules.customCancel', 'Cancel')}
      </Button>
      {error ? (
        <p className="w-full text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** Edit manually's Add: a rule the member writes straight into the pane (Every task until moved). */
export function AddRuleRow({ onAdd }: { onAdd: (text: string) => void }): React.JSX.Element {
  const t = useTranslate()
  const [text, setText] = useState('')
  useFormDirty('add-rule', text !== '')
  const add = (): void => {
    if (text.trim()) {
      onAdd(text.trim())
      setText('')
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2" data-setup-rules-manual-add>
      <Input
        value={text}
        maxLength={MAX_RULE_TEXT_CHARS}
        density="compact"
        className="min-w-56 flex-1"
        placeholder={t(
          'workflow.setup.rules.manualAddPlaceholder',
          'Write a rule, e.g. Run the tests before pushing'
        )}
        aria-label={t('workflow.setup.rules.manualAdd', 'New rule')}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && add()}
        data-setup-rules-manual-add-text
      />
      <Button
        type="button"
        size="xs"
        variant="outline"
        disabled={!text.trim()}
        onClick={add}
        data-setup-rules-manual-add-submit
      >
        {t('workflow.setup.rules.manualAddSubmit', 'Add rule')}
      </Button>
    </div>
  )
}
