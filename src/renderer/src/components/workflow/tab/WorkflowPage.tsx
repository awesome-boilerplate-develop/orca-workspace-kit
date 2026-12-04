import type React from 'react'
import { cn } from '@/lib/class-names'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/**
 * Scrolling column every workflow screen sits in: a page heading, a subtitle, then the screen. A `footer` stays fixed
 * under the scrolling part (the settings page's Apply changes bar).
 */
export function WorkflowPage({
  title,
  subtitle,
  subtitleIsPath,
  action,
  children,
  footer,
  density = 'workflow',
  wide = false,
  testId
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  subtitleIsPath?: boolean
  action?: React.ReactNode
  children?: React.ReactNode
  footer?: React.ReactNode
  /** `settings`: the Settings column (720px) and its row density, for pages made of settings groups. */
  density?: 'workflow' | 'settings'
  /** With `settings` density: the 1040px column for pages that lay topics out in two columns. */
  wide?: boolean
  testId: string
}): React.JSX.Element {
  const content = (
    <div
      className={cn(
        'mx-auto flex w-full flex-col gap-5 px-8 py-6',
        density === 'settings'
          ? cn('settings-view-shell', wide ? 'max-w-[1040px]' : 'max-w-[720px]')
          : 'max-w-5xl'
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="truncate text-xl font-semibold leading-tight">{title}</h1>
          {subtitle ? (
            <p
              className={cn(
                'select-text break-words text-xs text-muted-foreground',
                subtitleIsPath && 'break-all font-mono'
              )}
            >
              {subtitle}
            </p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </header>
      {children}
    </div>
  )
  return footer ? (
    <div
      data-workflow-page={testId}
      className="@container flex h-full min-h-0 flex-col bg-editor-surface"
    >
      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-sleek">{content}</div>
      {footer}
    </div>
  ) : (
    <div
      data-workflow-page={testId}
      className="@container h-full min-h-0 overflow-y-auto bg-editor-surface scrollbar-sleek"
    >
      {content}
    </div>
  )
}

/** A titled `Card` on a workflow screen; the title is a real heading so screen readers can jump to it. */
export function WorkflowCard({
  title,
  action,
  children
}: {
  title: React.ReactNode
  action?: React.ReactNode
  children?: React.ReactNode
}): React.JSX.Element {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {title}
        </CardTitle>
        {action ? <div data-slot="card-action">{action}</div> : null}
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-3">{children}</div>
      </CardContent>
    </Card>
  )
}
