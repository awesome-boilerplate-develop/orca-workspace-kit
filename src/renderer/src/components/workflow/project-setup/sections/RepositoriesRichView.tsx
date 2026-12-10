import type React from 'react'
import { useRef, useState } from 'react'
import { Pencil } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Input } from '@/components/ui/input'
import { MarkdownPreviewBody } from '@/components/editor/markdown-preview/render-tree/MarkdownPreviewBody'
import { REPO_WHAT_MAX_CHARS } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type { RepositoryPreviewLine } from './repositories-preview-lines'

const INLINE_COMPONENTS = {
  p: ({ children }: { children?: React.ReactNode }) => <>{children}</>
}

function InlineMarkdown({ text }: { text: string }): React.JSX.Element {
  return <MarkdownPreviewBody content={text} components={INLINE_COMPONENTS} />
}

function DescriptionEditor({
  line,
  onSave
}: {
  line: RepositoryPreviewLine
  onSave: (path: string, what: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(line.what)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const close = (): void => {
    setEditing(false)
    requestAnimationFrame(() => buttonRef.current?.focus())
  }
  if (editing) {
    return (
      <Input
        autoFocus
        value={value}
        maxLength={REPO_WHAT_MAX_CHARS}
        aria-label={t('workflow.setup.repos.whatField', 'What {{repo}} is', { repo: line.path })}
        className="inline-flex w-64 max-w-full"
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => setEditing(false)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            event.stopPropagation()
            onSave(line.path, value.trim())
            close()
          } else if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            close()
          }
        }}
      />
    )
  }
  return (
    <button
      ref={buttonRef}
      type="button"
      data-setup-repo-what={line.path}
      aria-label={t('workflow.setup.repos.editWhat', 'Edit what {{repo}} is', { repo: line.path })}
      className={cn(
        'cursor-text rounded-sm px-0.5 underline decoration-dotted underline-offset-2 hover:bg-muted focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none',
        line.what === '' ? 'text-muted-foreground italic' : ''
      )}
      onClick={() => {
        setValue(line.what)
        setEditing(true)
      }}
    >
      {line.what === '' ? t('workflow.setup.repos.addWhat', '(add what it is)') : line.what}
    </button>
  )
}

/**
 * The section as Orca's markdown preview renders it, read-only except each line's bracketed description (the
 * rich editor cannot lock everything but those spans). Enter saves, Esc cancels.
 */
export function RepositoriesRichView({
  lines,
  highlights,
  onSaveWhat
}: {
  lines: readonly RepositoryPreviewLine[]
  highlights: ReadonlySet<string>
  onSaveWhat: (path: string, what: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="flex flex-col gap-2 text-sm" data-setup-repos-rich>
      <div className="text-base font-semibold" data-setup-repos-heading>
        {t('workflow.workspace.repositories', 'Repositories')}
      </div>
      {lines.length === 0 ? (
        <p className="text-muted-foreground">{t('workflow.setup.repos.none', 'None yet.')}</p>
      ) : (
        <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5">
          {lines.map((line) => (
            <li
              key={line.path}
              data-setup-repo={line.path}
              data-setup-repo-changed={highlights.has(line.path) || undefined}
              className={cn(
                'rounded-sm leading-relaxed wrap-anywhere',
                highlights.has(line.path) ? 'bg-theme-accent/10' : ''
              )}
            >
              <InlineMarkdown text={line.prefix.replace(/^- /, '')} />{' '}
              {line.what === '' ? null : <span aria-hidden="true">(</span>}
              <DescriptionEditor key={line.what} line={line} onSave={onSaveWhat} />
              {line.what === '' ? null : <span aria-hidden="true">)</span>}
              <InlineMarkdown text={line.rest} />
              {line.yours ? (
                <span
                  data-setup-repo-yours
                  className="ml-1.5 inline-flex items-center gap-0.5 text-xs text-muted-foreground"
                >
                  <Pencil className="size-3" aria-hidden />
                  {t('workflow.setup.repos.yours', 'yours')}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
