import type React from 'react'

const TOKEN_RE = /(`[^`]*`|\*\*[^*]+\*\*|\[[^\]]*\]\([^)]*\)|^## .*$)/g

function tokenClass(part: string): string | null {
  if (part.startsWith('## ')) {
    return 'font-semibold text-theme-accent'
  }
  if (part.startsWith('`')) {
    return 'font-medium text-foreground'
  }
  if (part.startsWith('**')) {
    return 'font-semibold text-foreground'
  }
  return part.startsWith('[') ? 'text-theme-accent underline' : null
}

function highlighted(line: string): React.ReactNode {
  let offset = 0
  return line.split(TOKEN_RE).map((part) => {
    const at = offset
    offset += part.length
    const className = tokenClass(part)
    return className ? (
      <span key={at} className={className}>
        {part}
      </span>
    ) : (
      part
    )
  })
}

/** Read-only markdown source of the section, with line numbers and light highlighting. */
export function RepositoriesSourceView({ text }: { text: string }): React.JSX.Element {
  const raw = text.split('\n')
  const lines = raw.map((line, n) => ({
    at: raw.slice(0, n).reduce((sum, previous) => sum + previous.length + 1, 0),
    number: n + 1,
    line
  }))
  return (
    <ol
      className="m-0 list-none p-0 font-mono text-xs leading-relaxed select-text"
      data-setup-repos-source
    >
      {lines.map((row) => (
        <li key={row.at} className="flex gap-3">
          <span aria-hidden className="w-6 shrink-0 text-right text-muted-foreground select-none">
            {row.number}
          </span>
          <span className="min-w-0 whitespace-pre-wrap wrap-anywhere">{highlighted(row.line)}</span>
        </li>
      ))}
    </ol>
  )
}
