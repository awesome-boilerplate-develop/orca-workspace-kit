import type {
  WorkspaceBoardItem,
  WorkspaceBoardStatusCategory,
  WorkspaceBoardThirdGrouping
} from './workspace-board-item'

export type WorkspaceBoardStateFilter = 'open' | 'done' | 'all'
export type WorkspaceBoardGroupMode = 'status' | 'feature' | WorkspaceBoardThirdGrouping

export type WorkspaceBoardFilter = {
  /** Index of one scope, or null for all. */
  scope: number | null
  state: WorkspaceBoardStateFilter
  mine: boolean
  query: string
}

export type WorkspaceBoardRow = { item: WorkspaceBoardItem; depth: 0 | 1 }

export type WorkspaceBoardGroup = {
  key: string
  label: string
  /** Set for status groups (dot colour) and feature groups. */
  tone: WorkspaceBoardStatusCategory | 'feature' | null
  rows: WorkspaceBoardRow[]
  /** Number of items, not rows: a feature's own row is not counted among its children. */
  count: number
  /** Collapsed on first show. */
  collapsed: boolean
}

export const NO_FEATURE_GROUP_KEY = '\0no-feature'
export const NO_VALUE_GROUP_KEY = '\0none'

/** Items from each scope's read as one list: an item in several scopes appears once and remembers them all. */
export function mergeBoardScopes(
  perScope: readonly (readonly WorkspaceBoardItem[])[]
): WorkspaceBoardItem[] {
  const merged = new Map<string, WorkspaceBoardItem>()
  perScope.forEach((items, index) => {
    for (const item of items) {
      const known = merged.get(item.key)
      if (known) {
        known.scopes = [...new Set([...known.scopes, index])].sort((a, b) => a - b)
      } else {
        merged.set(item.key, { ...item, scopes: [index] })
      }
    }
  })
  return [...merged.values()]
}

export function filterBoardItems(
  items: readonly WorkspaceBoardItem[],
  filter: WorkspaceBoardFilter
): WorkspaceBoardItem[] {
  const query = filter.query.trim().toLowerCase()
  return items.filter((item) => {
    if (filter.scope !== null && !item.scopes.includes(filter.scope)) {
      return false
    }
    const done = item.status.category === 'done'
    if ((filter.state === 'open' && done) || (filter.state === 'done' && !done)) {
      return false
    }
    if (filter.mine && !item.assignee?.mine) {
      return false
    }
    return (
      query === '' ||
      `${item.title} ${item.displayId} ${item.repository ?? ''}`.toLowerCase().includes(query)
    )
  })
}

/** Children done / children, counted over everything loaded so the filters do not change a feature's progress. */
export function featureProgress(
  all: readonly WorkspaceBoardItem[],
  featureKey: string
): { done: number; total: number } {
  const children = all.filter((item) => item.parent?.key === featureKey)
  return {
    done: children.filter((item) => item.status.category === 'done').length,
    total: children.length
  }
}

const CATEGORY_ORDER: Record<WorkspaceBoardStatusCategory, number> = {
  'in-progress': 0,
  todo: 1,
  done: 2
}

function byStatus(items: readonly WorkspaceBoardItem[]): WorkspaceBoardGroup[] {
  const groups = new Map<string, WorkspaceBoardGroup>()
  for (const item of items) {
    const key = `${item.status.category}\0${item.status.name}`
    const group = groups.get(key) ?? {
      key,
      label: item.status.name,
      tone: item.status.category,
      rows: [],
      count: 0,
      collapsed: item.status.category === 'done'
    }
    group.rows.push({ item, depth: 0 })
    group.count += 1
    groups.set(key, group)
  }
  const order = (group: WorkspaceBoardGroup): number =>
    CATEGORY_ORDER[group.rows[0]?.item.status.category ?? 'todo']
  return [...groups.values()].sort((a, b) => order(a) - order(b))
}

function byFeature(
  items: readonly WorkspaceBoardItem[],
  all: readonly WorkspaceBoardItem[],
  noFeatureLabel: string
): WorkspaceBoardGroup[] {
  const parentKeys = new Set(all.flatMap((item) => (item.parent ? [item.parent.key] : [])))
  const isFeature = (item: WorkspaceBoardItem): boolean =>
    item.type === 'feature' || parentKeys.has(item.key)
  const groups = new Map<string, WorkspaceBoardGroup>()
  const groupOf = (key: string, label: string): WorkspaceBoardGroup => {
    const group = groups.get(key) ?? {
      key,
      label,
      tone: 'feature' as const,
      rows: [],
      count: 0,
      collapsed: false
    }
    groups.set(key, group)
    return group
  }
  const rest: WorkspaceBoardItem[] = []
  for (const item of items) {
    if (isFeature(item) && !item.parent) {
      groupOf(item.key, item.title).rows.unshift({ item, depth: 0 })
    } else if (item.parent) {
      const group = groupOf(item.parent.key, item.parent.title)
      group.rows.push({ item, depth: 1 })
      group.count += 1
    } else {
      rest.push(item)
    }
  }
  const result = [...groups.values()]
  if (rest.length > 0) {
    result.push({
      key: NO_FEATURE_GROUP_KEY,
      label: noFeatureLabel,
      tone: null,
      rows: rest.map((item) => ({ item, depth: 0 })),
      count: rest.length,
      collapsed: false
    })
  }
  return result
}

function byValue(
  items: readonly WorkspaceBoardItem[],
  valueOf: (item: WorkspaceBoardItem) => string | null,
  noneLabel: string
): WorkspaceBoardGroup[] {
  const groups = new Map<string, WorkspaceBoardGroup>()
  for (const item of items) {
    const value = valueOf(item)
    const key = value ?? NO_VALUE_GROUP_KEY
    const group = groups.get(key) ?? {
      key,
      label: value ?? noneLabel,
      tone: null,
      rows: [],
      count: 0,
      collapsed: false
    }
    group.rows.push({ item, depth: 0 })
    group.count += 1
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) =>
    a.key === NO_VALUE_GROUP_KEY
      ? 1
      : b.key === NO_VALUE_GROUP_KEY
        ? -1
        : a.label.localeCompare(b.label)
  )
}

/** `items` are the filtered rows; `all` is everything loaded, so a feature outside the filter still names its children. */
export function groupBoardItems(
  items: readonly WorkspaceBoardItem[],
  all: readonly WorkspaceBoardItem[],
  mode: WorkspaceBoardGroupMode,
  labels: { noFeature: string; noValue: string }
): WorkspaceBoardGroup[] {
  switch (mode) {
    case 'status':
      return byStatus(items)
    case 'feature':
      return byFeature(items, all, labels.noFeature)
    case 'repository':
      return byValue(items, (item) => item.repository, labels.noValue)
    case 'area-path':
    case 'project':
    case 'team':
      return byValue(items, (item) => item.group, labels.noValue)
  }
}
