import { isAlias, isMap, isNode, isScalar, isSeq, visit } from 'yaml'
import type { Document, Node, Pair, YAMLSeq } from 'yaml'
import { isDeepEqual } from '../workflow/canonical-deep-equal'
import type { YamlPath } from './workspace-instructions-owned-keys'
import { ownedKeysAt } from './workspace-instructions-owned-keys'

// Patching a parsed frontmatter document to a new config: only the changed nodes change, so style and comments stay.

const LEGACY_WORK_SOURCE_KEYS = ['project', 'team', 'board']

/** An older file holds one board as flat keys under `workSource`; a rewrite replaces them with `scopes`. */
export function dropLegacyWorkSourceKeys(doc: Document): void {
  if (!isMap(doc.getIn(['workSource'], true)) || doc.hasIn(['workSource', 'scopes'])) {
    return
  }
  for (const key of LEGACY_WORK_SOURCE_KEYS) {
    doc.deleteIn(['workSource', key])
  }
}

export function patchValue(doc: Document, path: YamlPath, before: unknown, after: unknown): void {
  if (isDeepEqual(before, after)) {
    return
  }
  const current = path.length === 0 ? doc.contents : doc.getIn(path, true)
  if (after === undefined) {
    deleteOwned(doc, path)
    return
  }
  // Into the map that is there: keys the member added under an owned key stay.
  if (isPlainObject(after) && isMap(current)) {
    const was = isPlainObject(before) ? before : {}
    for (const key of Object.keys(after)) {
      patchValue(doc, [...path, key], was[key], after[key])
    }
    for (const key of Object.keys(was)) {
      if (!(key in after)) {
        deleteOwned(doc, [...path, key])
      }
    }
    return
  }
  if (Array.isArray(before) && Array.isArray(after) && isSeq(current)) {
    if (after.every((item) => !isPlainObject(item) && !Array.isArray(item))) {
      // Keep the sequence node and every retained scalar node, so style and comments stay.
      const pool = [...current.items]
      current.items = after.map((item) => {
        const index = pool.findIndex((node) => isScalar(node) && node.value === item)
        return index === -1 ? doc.createNode(item) : pool.splice(index, 1)[0]
      })
      return
    }
    if (patchKeyedSequence(doc, current, path, before, after)) {
      return
    }
  }
  if (isScalar(current) && !isPlainObject(after) && !Array.isArray(after)) {
    current.value = after
    return
  }
  // Replacing a node that holds aliases would inline them and drop the anchor's extra keys.
  if (containsAlias(current)) {
    throw new Error('YAML aliases block a safe update')
  }
  if (hasUnknownChildren(current, path)) {
    throw new Error(`the member's own keys under ${path.join('.')} would be replaced`)
  }
  refuseToDropComment(doc, path)
  const node = doc.createNode(after)
  flowScalarSequences(node)
  doc.setIn(path, node)
}

/** Removes the owned part of the value at `path`; keys the member added under it stay, and so does their map. */
function deleteOwned(doc: Document, path: YamlPath): void {
  const current = doc.getIn(path, true)
  const owned = ownedKeysAt(path)
  if (isMap(current) && owned !== null) {
    for (const pair of current.items.slice()) {
      const key = isScalar(pair.key) ? String(pair.key.value) : null
      if (key !== null && owned.has(key)) {
        deleteOwned(doc, [...path, key])
      }
    }
    if (current.items.length > 0) {
      return
    }
  }
  refuseToDropComment(doc, path)
  doc.deleteIn(path)
}

/** Whether the value at `path` (its key and everything under it) carries a comment: losing it is refused. */
function refuseToDropComment(doc: Document, path: YamlPath): void {
  const parent = path.length === 0 ? null : doc.getIn(path.slice(0, -1), true)
  const pair = isMap(parent)
    ? parent.items.find((item) => isScalar(item.key) && item.key.value === path.at(-1))
    : undefined
  if (pair && carriesComment(pair)) {
    throw new Error(`a comment of the member's would be deleted with ${path.join('.')}`)
  }
}

function carriesComment(pair: Pair): boolean {
  let found = false
  for (const node of [pair.key, pair.value]) {
    if (isNode(node)) {
      visit(node, (_key, inner) => {
        if (isNode(inner) && (inner.comment || inner.commentBefore)) {
          found = true
          return visit.BREAK
        }
        return undefined
      })
    }
  }
  return found
}

function hasUnknownChildren(node: unknown, path: YamlPath): boolean {
  if (isSeq(node)) {
    return node.items.some((item, index) => hasUnknownChildren(item, [...path, index]))
  }
  const owned = isMap(node) ? ownedKeysAt(path) : null
  if (!isMap(node) || owned === null) {
    return false
  }
  return node.items.some((pair) => {
    const key = isScalar(pair.key) ? String(pair.key.value) : null
    return key === null || !owned.has(key) || hasUnknownChildren(pair.value, [...path, key])
  })
}

function containsAlias(node: unknown): boolean {
  let found = false
  if (isAlias(node)) {
    return true
  }
  if (isMap(node) || isSeq(node)) {
    visit(node, {
      Alias() {
        found = true
        return visit.BREAK
      }
    })
  }
  return found
}

/** Repo entries are matched by `path`, so kept entries keep their comments and unknown keys. */
function patchKeyedSequence(
  doc: Document,
  seq: YAMLSeq,
  path: YamlPath,
  before: unknown[],
  after: unknown[]
): boolean {
  const keyOf = (value: unknown): string | null =>
    isPlainObject(value) && typeof value.path === 'string' ? value.path : null
  const nodes = new Map<string, unknown>()
  const aliased = new Set<string>()
  for (const item of seq.items) {
    // An entry may be an alias (`- *shell`): find its key through the anchor, but keep the alias node.
    const entry = isAlias(item) ? item.resolve(doc) : item
    const key = isMap(entry) ? entry.get('path') : undefined
    if (typeof key === 'string') {
      nodes.set(key, item)
      if (isAlias(item)) {
        aliased.add(key)
      }
    }
  }
  const previous = new Map(before.map((entry) => [keyOf(entry), entry]))
  if (after.some((entry) => keyOf(entry) === null) || previous.has(null)) {
    return false
  }
  if ([...previous.keys()].some((key) => key !== null && !nodes.has(key))) {
    return false
  }
  seq.items = after.map((entry) => {
    const kept = nodes.get(keyOf(entry) ?? '')
    if (kept) {
      return kept
    }
    const node = doc.createNode(entry)
    flowScalarSequences(node)
    return node
  })
  after.forEach((entry, index) => {
    const old = previous.get(keyOf(entry))
    if (old === undefined) {
      return
    }
    // Editing through an alias would also edit its anchor; the caller reports invalid-yaml.
    if (aliased.has(keyOf(entry) ?? '') && !isDeepEqual(old, entry)) {
      throw new Error('YAML alias entries cannot be edited in place')
    }
    patchValue(doc, [...path, index], old, entry)
  })
  return true
}

export function flowScalarSequences(node: Node | null): void {
  if (!node) {
    return
  }
  visit(node, {
    Seq(_, seq) {
      if (seq.items.every((item) => isScalar(item))) {
        seq.flow = true
      }
    }
  })
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
