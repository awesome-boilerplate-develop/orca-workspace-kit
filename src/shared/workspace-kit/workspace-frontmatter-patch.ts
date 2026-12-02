import { isAlias, isMap, isScalar, isSeq, visit } from 'yaml'
import type { Document, Node, YAMLSeq } from 'yaml'
import { isDeepEqual } from '../workflow/canonical-deep-equal'

// Patching a parsed frontmatter document to a new config: only the changed nodes change, so style and comments stay.

type YamlPath = (string | number)[]

export function patchValue(doc: Document, path: YamlPath, before: unknown, after: unknown): void {
  if (isDeepEqual(before, after)) {
    return
  }
  if (after === undefined) {
    doc.deleteIn(path)
    return
  }
  const current = path.length === 0 ? doc.contents : doc.getIn(path, true)
  if (isPlainObject(before) && isPlainObject(after) && isMap(current)) {
    for (const key of Object.keys(after)) {
      patchValue(doc, [...path, key], before[key], after[key])
    }
    for (const key of Object.keys(before)) {
      if (!(key in after)) {
        doc.deleteIn([...path, key])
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
  const node = doc.createNode(after)
  flowScalarSequences(node)
  doc.setIn(path, node)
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
