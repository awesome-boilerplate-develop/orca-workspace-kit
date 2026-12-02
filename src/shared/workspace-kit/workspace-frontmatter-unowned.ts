import { isAlias, isMap, isNode, isScalar, parseDocument, visit } from 'yaml'
import type { Document } from 'yaml'
import { isDeepEqual } from '../workflow/canonical-deep-equal'
import { unknownPart } from './workspace-instructions-owned-keys'

function valuesOf(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : {}
}

const lf = (text: string): string => text.replace(/\r\n/g, '\n')

/** Whether the YAML uses an anchor or alias anywhere: a change to one node can then change another key's value. */
export function hasYamlAnchors(doc: Document): boolean {
  let found = false
  visit(doc, (_key, node) => {
    if (isAlias(node) || (isNode(node) && node.anchor)) {
      found = true
      return visit.BREAK
    }
    return undefined
  })
  return found
}

/**
 * Whether patching the frontmatter changed a key Aurox does not own: its resolved value (an alias to a patched anchor
 * would change it) or its source lines (a rewrite would reformat its comments). Then the edit is refused, not written.
 */
export function unownedFrontmatterChanged(
  before: string,
  after: string,
  owned: readonly string[]
): boolean {
  const was = parseDocument(before)
  const now = parseDocument(after)
  if (was.errors.length > 0 || now.errors.length > 0 || !isMap(was.contents)) {
    return true
  }
  const ownedKeys = new Set(owned)
  const wasValues = valuesOf(was.toJS())
  const nowValues = valuesOf(now.toJS())
  for (const key of new Set([...Object.keys(wasValues), ...Object.keys(nowValues)])) {
    const rest = ownedKeys.has(key)
      ? [unknownPart(wasValues[key], [key]), unknownPart(nowValues[key], [key])]
      : [wasValues[key], nowValues[key]]
    if (!isDeepEqual(rest[0], rest[1])) {
      return true
    }
  }
  const source = lf(before)
  const rewritten = lf(after)
  return was.contents.items.some((pair) => {
    if (!isScalar(pair.key) || ownedKeys.has(String(pair.key.value)) || !pair.key.range) {
      return false
    }
    const valueEnd = isScalar(pair.value) || isMap(pair.value) ? pair.value.range?.[1] : undefined
    const from = source.lastIndexOf('\n', pair.key.range[0] - 1) + 1
    const lineEnd = source.indexOf('\n', Math.max((valueEnd ?? pair.key.range[1]) - 1, from))
    const lines = source.slice(from, lineEnd === -1 ? source.length : lineEnd)
    return !rewritten.includes(lines)
  })
}
