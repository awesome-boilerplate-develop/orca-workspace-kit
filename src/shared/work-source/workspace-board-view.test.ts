import { describe, expect, it } from 'vitest'
import type { WorkspaceBoardItem } from './workspace-board-item'
import {
  featureProgress,
  filterBoardItems,
  groupBoardItems,
  mergeBoardScopes
} from './workspace-board-view'

function item(key: string, patch: Partial<WorkspaceBoardItem> = {}): WorkspaceBoardItem {
  return {
    provider: 'github',
    key,
    displayId: key,
    title: key,
    url: '',
    type: 'story',
    status: { name: 'Todo', category: 'todo' },
    parent: null,
    assignee: null,
    repository: null,
    group: null,
    updatedAt: null,
    scopes: [],
    ...patch
  }
}

const LABELS = { noFeature: 'No feature', noValue: 'None' }

describe('workspace board view', () => {
  it('lists an item present in two scopes once and remembers both', () => {
    const merged = mergeBoardScopes([[item('a'), item('b')], [item('b')]])
    expect(merged.map((entry) => [entry.key, entry.scopes])).toEqual([
      ['a', [0]],
      ['b', [0, 1]]
    ])
  })

  it('counts a feature’s progress over everything loaded, not the filtered rows', () => {
    const all = [
      item('F', { type: 'feature' }),
      item('c1', { parent: { key: 'F', title: 'F' }, status: { name: 'Done', category: 'done' } }),
      item('c2', { parent: { key: 'F', title: 'F' } })
    ]
    expect(featureProgress(all, 'F')).toEqual({ done: 1, total: 2 })
    const open = filterBoardItems(all, { scope: null, state: 'open', mine: false, query: '' })
    const [group] = groupBoardItems(open, all, 'feature', LABELS)
    expect(group.rows.map((row) => [row.item.key, row.depth])).toEqual([
      ['F', 0],
      ['c2', 1]
    ])
  })

  it('puts items without a parent in No feature and folds Done groups by default', () => {
    const all = [item('x'), item('d', { status: { name: 'Done', category: 'done' } })]
    expect(groupBoardItems(all, all, 'feature', LABELS).map((group) => group.label)).toEqual([
      'No feature'
    ])
    const byStatus = groupBoardItems(all, all, 'status', LABELS)
    expect(byStatus.map((group) => [group.label, group.collapsed])).toEqual([
      ['Todo', false],
      ['Done', true]
    ])
  })

  it('filters Mine and search by title, id and repository', () => {
    const all = [
      item('1', { assignee: { login: 'me', name: null, mine: true }, repository: 'o/api' }),
      item('2', { title: 'Login bug' })
    ]
    const base = { scope: null, state: 'all', mine: false, query: '' } as const
    expect(filterBoardItems(all, { ...base, mine: true }).map((entry) => entry.key)).toEqual(['1'])
    expect(filterBoardItems(all, { ...base, query: 'API' }).map((entry) => entry.key)).toEqual([
      '1'
    ])
    expect(filterBoardItems(all, { ...base, query: 'login' }).map((entry) => entry.key)).toEqual([
      '2'
    ])
  })
})
