import type React from 'react'
import { useRef, useState } from 'react'
import { Pencil } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { MarkdownPreviewBody } from '@/components/editor/markdown-preview/render-tree/MarkdownPreviewBody'
import { CLONE_INTRO_LINE } from '../../../../../../shared/workspace-kit/workspace-instructions-body'
import { REPO_WHAT_MAX_CHARS } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type { RepositoryPreviewLine } from './repositories-preview-lines'

// Links are shown, never followed: the preview is not a place to leave the step.
const INLINE_COMPONENTS = {
  p: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  a: ({ children }: { children?: React.ReactNode }) => (
    <span className="text-theme-accent underline underline-offset-2">{children}</span>
  ),
  code: ({ children }: { children?: React.ReactNode }) => (
    <code className="rounded-sm bg-muted px-1 font-mono text-xs">{children}</code>
  )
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
  const spanRef = useRef<HTMLSpanElement>(null)
  const close = (): void => {
    setEditing(false)
    requestAnimationFrame(() => spanRef.current?.focus())
  }
  if (editing) {
    return (
      <Input
        autoFocus
        value={value}
        maxLength={REPO_WHAT_MAX_CHARS}
        aria-label={t('workflow.setup.repos.whatField', 'What {{repo}} is', { repo: line.path })}
        className="inline-block h-6 w-[min(100%,28rem)] align-baseline"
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
  const startEditing = (): void => {
    setValue(line.what)
    setEditing(true)
  }
  // An inline span, not a button: a button is an inline-block with centered text and would wrap as one block.
  return (
    <span
      ref={spanRef}
      role="button"
      tabIndex={0}
      data-setup-repo-what={line.path}
      aria-label={t('workflow.setup.repos.editWhat', 'Edit what {{repo}} is', { repo: line.path })}
      className={cn(
        'cursor-text rounded-sm underline decoration-dotted underline-offset-2 hover:bg-muted focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none',
        line.what === '' ? 'text-muted-foreground italic' : ''
      )}
      onClick={startEditing}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          startEditing()
        }
      }}
    >
      {line.what === '' ? t('workflow.setup.repos.addWhat', '(add what it is)') : line.what}
    </span>
  )
}

/**
 * The section as Orca's markdown preview renders it, read-only except each entry's description after the bold name:
 * inline text that wraps with the line. Enter saves, Esc cancels.
 */
export function RepositoriesRichView({
  lines,
  highlights,
  cloneIntro,
  describing,
  onSaveWhat
}: {
  lines: readonly RepositoryPreviewLine[]
  highlights: ReadonlySet<string>
  /** Apply writes the clone sentence under the heading. */
  cloneIntro: boolean
  /** The agent is writing the empty descriptions: a bar stands in for each. */
  describing: boolean
  onSaveWhat: (path: string, what: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="flex flex-col gap-2 text-sm" data-setup-repos-rich>
      <div className="text-base font-semibold" data-setup-repos-heading>
        {t('workflow.workspace.repositories', 'Repositories')}
      </div>
      {cloneIntro ? (
        <p className="m-0 text-muted-foreground" data-setup-repos-clone-intro>
          {CLONE_INTRO_LINE}
        </p>
      ) : null}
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
              <InlineMarkdown text={line.prefix.replace(/^- /, '')} />
              {line.willClone ? (
                <Badge
                  variant="outline"
                  className="ml-1.5 align-baseline"
                  data-setup-repo-will-clone
                >
                  {t('workflow.setup.repos.willClone', 'Will clone')}
                </Badge>
              ) : null}
              {': '}
              {describing && line.what === '' ? (
                <span
                  role="status"
                  aria-label={t('workflow.setup.repos.describingWhat', 'Description being written')}
                  data-setup-repo-skeleton={line.path}
                  className="inline-block h-3.5 w-40 max-w-full animate-pulse rounded-sm bg-foreground/10 align-middle motion-reduce:animate-none"
                />
              ) : (
                <DescriptionEditor key={line.what} line={line} onSave={onSaveWhat} />
              )}
              {line.yours ? (
                <span
                  data-setup-repo-yours
                  className="ml-1.5 inline-flex items-center gap-0.5 text-xs text-muted-foreground"
                >
                  <Pencil className="size-3" aria-hidden />
                  {t('workflow.setup.repos.yours', 'yours')}
                </span>
              ) : null}
              {line.details.length > 0 ? (
                <ul className="m-0 mt-1 flex list-[circle] flex-col gap-0.5 pl-5 text-muted-foreground">
                  {line.details.map((detail) => (
                    <li key={detail}>
                      <InlineMarkdown text={detail.replace(/^\s*- /, '')} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
