import type React from 'react'
import { cn } from '@/lib/class-names'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/** Scrolling column every workflow screen sits in: a page heading, a subtitle, then the screen. */
export function WorkflowPage({
  title,
  subtitle,
  subtitleIsPath,
  action,
  children,
  testId
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  subtitleIsPath?: boolean
  action?: React.ReactNode
  children?: React.ReactNode
  testId: string
}): React.JSX.Element {
  return (
    <div
      data-workflow-page={testId}
      className="@container h-full min-h-0 overflow-y-auto bg-background scrollbar-sleek"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-8 py-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h1 className="truncate text-xl font-semibold leading-tight">{title}</h1>
            {subtitle ? (
              <p
                className={cn(
                  'select-text break-all text-xs text-muted-foreground',
                  subtitleIsPath && 'font-mono'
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
