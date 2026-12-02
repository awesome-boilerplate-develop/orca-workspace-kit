import { isMap, isScalar, parseDocument, stringify } from 'yaml'
import type { Document } from 'yaml'
import { splitFrontmatter } from './markdown-frontmatter-split'

// Reading a rule file's `when` needs no Markdown parser: the workspace tabs read it at startup, so it lives apart from
// the writer that checks bullets with remark.

export type WorkspaceRuleFile = {
  /** The one line `instructions.md` shows so agents know when to open the rule. */
  when: string
  content: string
  /** Add the content's lines missing from a file already there; its `when` and body stay as they are. */
  addLines?: boolean
}

export type WorkspaceRuleFileError =
  | 'missing-frontmatter'
  | 'missing-when'
  | 'invalid-yaml'
  /** Added lines would land inside a code block, comment or HTML block, or open one, where they do not read. */
  | 'unterminated-markdown'

export type WorkspaceRuleFileReadResult =
  | ({ ok: true } & WorkspaceRuleFile)
  | { ok: false; error: WorkspaceRuleFileError }

/** `headerComment` is a block scalar's `| # comment`, which sits inside the value range. */
export type WhenValue = { value: string; start: number; end: number; headerComment: string }
export type WhenLookup =
  | { ok: true; when: WhenValue }
  | { ok: false; error: WorkspaceRuleFileError }

const RAW_WHEN_RE = /^when[ \t]*:[ \t]*([^\r\n]*)/m
// YAML indicators that start a flow collection, quote, block scalar, anchor, tag or sequence.
const YAML_INDICATOR_START_RE = /^[[\]{}"'|>&*!%@`#,?-]/

export function readWorkspaceRuleFile(text: string): WorkspaceRuleFileReadResult {
  const split = splitFrontmatter(text)
  if (!split) {
    return { ok: false, error: 'missing-frontmatter' }
  }
  const found = locateWhen(split.yaml)
  if (!found.ok) {
    return found
  }
  return { ok: true, when: found.when.value, content: split.body.replace(/^\r?\n/, '') }
}

export function locateWhen(yaml: string): WhenLookup {
  const doc = parseYaml(yaml)
  if (doc && doc.errors.length === 0) {
    const pair = isMap(doc.contents)
      ? doc.contents.items.find((item) => isScalar(item.key) && item.key.value === 'when')
      : undefined
    const node = pair?.value
    if (!isScalar(node) || typeof node.value !== 'string' || !node.range || !node.value.trim()) {
      return { ok: false, error: 'missing-when' }
    }
    const [start, end] = node.range
    const isBlock = node.type === 'BLOCK_LITERAL' || node.type === 'BLOCK_FOLDED'
    const header = isBlock ? (/^[^\r\n]*/.exec(yaml.slice(start))?.[0] ?? '') : ''
    const headerComment = /[ \t]+#.*$/.exec(header)?.[0] ?? ''
    return { ok: true, when: { value: node.value.trim(), start, end, headerComment } }
  }
  return repairUnquotedColonWhen(yaml)
}

// The spec's own example (`when: When writing code: …`) is invalid YAML only because of the
// unquoted `: `. Repair exactly that case; any other malformed frontmatter is refused.
function repairUnquotedColonWhen(yaml: string): WhenLookup {
  const invalid = { ok: false, error: 'invalid-yaml' } as const
  const match = RAW_WHEN_RE.exec(yaml)
  const value = match?.[1].replace(/(?:^|[ \t]+)#.*$/, '').trimEnd()
  if (!match || !value || !value.includes(': ') || YAML_INDICATOR_START_RE.test(value)) {
    return invalid
  }
  const lineEnd = match.index + match[0].length
  if (/^\r?\n[ \t]+\S/.test(yaml.slice(lineEnd))) {
    return invalid
  }
  const start = lineEnd - match[1].length
  const end = start + value.length
  const repaired = parseYaml(yaml.slice(0, start) + yamlScalar(value) + yaml.slice(end))
  if (!repaired || repaired.errors.length > 0 || repaired.get('when') !== value) {
    return invalid
  }
  return { ok: true, when: { value, start, end, headerComment: '' } }
}

function parseYaml(yaml: string): Document | null {
  try {
    return parseDocument(yaml)
  } catch {
    return null
  }
}

export function yamlScalar(value: string): string {
  return stringify(value, { lineWidth: 0 }).trimEnd()
}
