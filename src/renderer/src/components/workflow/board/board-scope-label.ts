import type {
  WorkSourceProviderId,
  WorkSourceScope
} from '../../../../../shared/workspace-kit/workspace-instructions-config'

const JIRA_FILTER_PREFIX = 'Filter: '

/** A scope as the board names it: the Project or filter, not the `owner/` the file keeps for matching. */
export function boardScopeLabel(provider: WorkSourceProviderId, scope: WorkSourceScope): string {
  const parts: (string | undefined)[] = (() => {
    switch (provider) {
      case 'github':
        return [scope.board ? scope.board.split('/').slice(1).join('/') : scope.project]
      case 'jira':
        return [scope.project, scope.board?.replace(JIRA_FILTER_PREFIX, '')]
      case 'azure-devops':
      case 'gitlab':
      case 'linear':
        return [scope.project, scope.team, scope.board]
    }
  })()
  const label = parts.filter(Boolean).join(' / ')
  return label === '' ? '—' : label
}

/** The hover text of a scope chip: everything the file saved for it. */
export function boardScopeDetail(scope: WorkSourceScope): string {
  return [scope.project, scope.team, scope.board].filter(Boolean).join(' / ')
}
