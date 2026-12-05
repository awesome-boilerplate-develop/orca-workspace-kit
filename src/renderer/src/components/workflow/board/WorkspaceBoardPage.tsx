import type React from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatUiCoarseRelativeTime } from '@/i18n/relative-time-format'
import { boardThirdGrouping } from '../../../../../shared/work-source/workspace-board-item'
import {
  filterBoardItems,
  groupBoardItems,
  type WorkspaceBoardGroup
} from '../../../../../shared/work-source/workspace-board-view'
import { WORK_SOURCE_PROVIDER_NAMES } from '../../../../../shared/workflow/workspace-setup-work-source'
import type { WorkflowWorkspaceView } from '../tab/workflow-workspace-view'
import { openSettingsTopic } from '../project-setup/settings/settings-topic-memory'
import { boardScopeLabel } from './board-scope-label'
import { useBoardClock } from './use-board-clock'
import { useWorkspaceBoard } from './use-workspace-board'
import {
  WorkspaceBoardFilters,
  useThirdGroupingLabel,
  type WorkspaceBoardFilterState
} from './WorkspaceBoardFilters'
import { WorkspaceBoardGroups } from './WorkspaceBoardGroups'
import {
  BoardBanner,
  BoardColumnHeader,
  BoardEmpty,
  BoardSkeleton,
  useLastLoadedText
} from './WorkspaceBoardNotices'

const INITIAL_FILTERS: WorkspaceBoardFilterState = {
  scope: null,
  state: 'open',
  mine: false,
  query: '',
  group: 'status'
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

/** The workspace's saved board as one read-only list (spec 3.7, "Sau Apply · mục Board"). */
export function WorkspaceBoardPage({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const now = useBoardClock()
  const instructions = view.snapshot?.instructions
  const connection = instructions?.status === 'ready' ? instructions.config.workSource : null
  const board = useWorkspaceBoard(view.root, connection)
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [folds, setFolds] = useState<Record<string, boolean>>({})
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const provider = connection?.provider ?? 'github'
  const third = boardThirdGrouping(provider)
  const thirdLabel = useThirdGroupingLabel(provider)

  const visible = useMemo(() => filterBoardItems(board.items, filters), [board.items, filters])
  const groups = useMemo(
    () =>
      groupBoardItems(visible, board.items, filters.group, {
        noFeature: t('workflow.board.noFeature', 'No feature'),
        noValue: t('workflow.board.noValue', 'None')
      }),
    [board.items, filters.group, t, visible]
  )
  // Done starts folded only while Done shows beside open work.
  const isCollapsed = (group: WorkspaceBoardGroup): boolean =>
    folds[`${filters.group}\0${group.key}`] ?? (group.collapsed && filters.state === 'all')
  const rowKeys = groups.flatMap((group) =>
    isCollapsed(group) ? [] : group.rows.map((row) => row.item.key)
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const root = rootRef.current
      if (
        event.key !== '/' ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTyping(event.target) ||
        !root ||
        root.offsetParent === null ||
        !(document.activeElement === document.body || root.contains(document.activeElement))
      ) {
        return
      }
      event.preventDefault()
      searchRef.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const moveSelection = (event: React.KeyboardEvent): void => {
    if (
      isTyping(event.target) ||
      (event.target instanceof HTMLElement && event.target.closest('button'))
    ) {
      return
    }
    const at = selectedKey ? rowKeys.indexOf(selectedKey) : -1
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next =
        event.key === 'ArrowDown' ? Math.min(at + 1, rowKeys.length - 1) : Math.max(at - 1, 0)
      const key = rowKeys[next]
      if (key !== undefined) {
        setSelectedKey(key)
        rootRef.current
          ?.querySelector(`[data-board-row="${CSS.escape(key)}"]`)
          ?.scrollIntoView({ block: 'nearest' })
      }
    } else if (event.key === 'Enter' && selectedKey) {
      const url = board.items.find((item) => item.key === selectedKey)?.url
      if (url) {
        event.preventDefault()
        openAppHttpLink(url, { destination: 'system' })
      }
    }
  }

  const changeBoard = (): void => {
    openSettingsTopic(view.root.key, 'work-source')
    view.showItem('project-setup')
  }
  const counts = {
    all: board.items.length,
    perScope: board.scopes.map((scope) => scope.items.length)
  }
  const providerName = WORK_SOURCE_PROVIDER_NAMES[provider]
  const loadedAt = board.scopes.reduce<number | null>(
    (latest, scope) =>
      scope.loadedAt !== null && (latest === null || scope.loadedAt > latest)
        ? scope.loadedAt
        : latest,
    null
  )
  const lastLoaded = useLastLoadedText(loadedAt, now)
  const refreshing = board.scopes.some((scope) => scope.loading)

  let body: React.JSX.Element
  if (!view.snapshot || board.phase === 'checking') {
    body = <BoardSkeleton thirdLabel={thirdLabel} />
  } else if (board.phase === 'no-board') {
    body = (
      <BoardEmpty
        title={t('workflow.board.noBoardTitle', 'No board for {{workspace}} yet', {
          workspace: view.root.name
        })}
        detail={t(
          'workflow.board.noBoardDetail',
          'Connect the place your team tracks work (Azure DevOps, Jira, GitHub, GitLab or Linear) in Project Setup. Aurox only reads it.'
        )}
        actionLabel={t('workflow.setup.workSource.connectBoard', 'Connect board')}
        onAction={changeBoard}
      />
    )
  } else if (board.phase === 'needs-project') {
    body = (
      <BoardEmpty
        title={t('workflow.board.needsProjectTitle', 'Choose a GitHub Project in Project Setup')}
        detail={t(
          'workflow.board.needsProjectDetail',
          'This workspace was connected to a repository. A workspace reads one GitHub Project as its board now.'
        )}
        actionLabel={t('workflow.setup.workSource.githubChooseButton', 'Choose a project')}
        onAction={changeBoard}
      />
    )
  } else if (board.phase === 'expired' || board.phase === 'failed') {
    body = (
      <BoardEmpty
        title={
          board.phase === 'expired'
            ? t('workflow.board.expiredTitle', 'Sign in again to read this board')
            : t('workflow.board.failedTitle', '{{provider}} could not be reached', {
                provider: providerName
              })
        }
        detail={
          board.phase === 'expired'
            ? t(
                'workflow.board.expiredDetail',
                'The saved sign-in for {{account}} no longer works. Sign in again, or choose another saved account in Project Setup.',
                { account: connection?.account ?? connection?.url ?? providerName }
              )
            : (board.message ?? '')
        }
        actionLabel={
          board.phase === 'expired'
            ? t('workflow.setup.workSource.reconnect', 'Reconnect')
            : t('workflow.workspace.retry', 'Retry')
        }
        onAction={board.phase === 'expired' ? changeBoard : board.refresh}
      />
    )
  } else if (board.scopes.every((scope) => scope.loading && scope.items.length === 0)) {
    body = <BoardSkeleton thirdLabel={thirdLabel} />
  } else {
    body = (
      <div
        role="grid"
        tabIndex={0}
        aria-label={t('workflow.menu.board', 'Board')}
        onKeyDown={moveSelection}
        className="outline-none"
      >
        <BoardColumnHeader thirdLabel={thirdLabel} />
        {groups.length === 0 ? (
          <BoardEmpty
            title={
              board.items.length === 0
                ? t('workflow.board.emptyTitle', 'No work items in this board')
                : t('workflow.board.noMatchTitle', 'Nothing matches')
            }
            detail={
              board.items.length === 0
                ? t('workflow.board.emptyDetail', 'This board has no work items yet.')
                : t(
                    'workflow.board.noMatchDetail',
                    'Try All scopes, All states, or clear the search.'
                  )
            }
          />
        ) : (
          <WorkspaceBoardGroups
            groups={groups}
            all={board.items}
            third={third}
            isCollapsed={isCollapsed}
            selectedKey={selectedKey}
            now={now}
            onToggle={(group) =>
              setFolds((current) => ({
                ...current,
                [`${filters.group}\0${group.key}`]: !isCollapsed(group)
              }))
            }
            onSelect={setSelectedKey}
          />
        )}
      </div>
    )
  }

  const showControls = board.phase === 'ready'
  return (
    <div
      ref={rootRef}
      data-workflow-page="board"
      className="@container flex h-full min-h-0 flex-col bg-editor-surface"
    >
      <header className="flex flex-col gap-2.5 border-b px-5 pt-4 pb-2.5">
        <div className="flex items-center gap-3">
          <h1 className="text-xl leading-tight font-semibold">
            {t('workflow.menu.board', 'Board')}
          </h1>
          <span className="flex-1" />
          {showControls ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={refreshing}
              aria-label={t('workflow.board.refresh', 'Refresh')}
              onClick={board.refresh}
            >
              <RefreshCw
                className={refreshing ? 'size-4 animate-spin motion-reduce:animate-none' : 'size-4'}
              />
              {t('workflow.board.refresh', 'Refresh')}
            </Button>
          ) : null}
        </div>
        {connection ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <b className="font-medium text-foreground">
              {providerName} · {connection.account ?? connection.url}
            </b>
            <span>
              ·{' '}
              {connection.scopes
                .map(
                  (scope, index) => board.scopes[index]?.label ?? boardScopeLabel(provider, scope)
                )
                .join('; ')}{' '}
              · {t('workflow.board.readOnly', 'read only')}
            </span>
            <Button type="button" size="inlineText" variant="link-underlined" onClick={changeBoard}>
              {t('workflow.setup.workSource.changeBoard', 'Change board')}
            </Button>
          </div>
        ) : null}
        {showControls ? (
          <WorkspaceBoardFilters
            provider={provider}
            scopes={board.scopes}
            counts={counts}
            filters={filters}
            searchRef={searchRef}
            onChange={(next) => setFilters((current) => ({ ...current, ...next }))}
          />
        ) : null}
      </header>
      {showControls
        ? board.scopes.flatMap((scope, index) =>
            scope.error ? (
              <BoardBanner
                key={JSON.stringify(scope.scope)}
                tone={scope.error.kind === 'expired' ? 'warning' : 'error'}
                title={t('workflow.board.scopeFailed', '{{provider}} could not read {{scope}}.', {
                  provider: providerName,
                  scope: boardScopeLabel(provider, scope.scope)
                })}
                detail={`${scope.error.message} ${
                  scope.items.length > 0
                    ? t('workflow.board.showingListFrom', 'Showing the list from {{when}}.', {
                        when: formatUiCoarseRelativeTime((scope.loadedAt ?? now) - now, intlLocale)
                      })
                    : ''
                }`.trim()}
                actionLabel={
                  scope.error.kind === 'expired'
                    ? t('workflow.setup.workSource.reconnect', 'Reconnect')
                    : t('workflow.workspace.retry', 'Retry')
                }
                onAction={
                  scope.error.kind === 'expired' ? changeBoard : () => board.retryScope(index)
                }
              />
            ) : (
              []
            )
          )
        : null}
      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-sleek">{body}</div>
      {showControls && groups.length + board.items.length > 0 ? (
        <footer className="flex flex-wrap items-center gap-2.5 border-t px-5 py-2 text-xs text-muted-foreground">
          <span>
            {t('workflow.board.footerCount', '{{shown}} of {{total}} items', {
              shown: visible.length,
              total: board.items.length
            })}{' '}
            · {lastLoaded}
          </span>
          {board.scopes.map((scope, index) =>
            scope.nextOffset !== null ? (
              <Button
                key={JSON.stringify(scope.scope)}
                type="button"
                size="xs"
                variant="outline"
                disabled={scope.loadingMore}
                onClick={() => board.loadMore(index)}
              >
                {board.scopes.length > 1
                  ? t('workflow.board.loadMoreScope', 'Load more · {{scope}}', {
                      scope: boardScopeLabel(provider, scope.scope)
                    })
                  : t('workflow.board.loadMore', 'Load more')}
              </Button>
            ) : null
          )}
        </footer>
      ) : null}
    </div>
  )
}
