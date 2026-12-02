import { isMap, isScalar, parseDocument, stringify } from 'yaml'
import type { Document } from 'yaml'
import { detectLineEnding } from './marked-block'
import { splitFrontmatter } from './markdown-frontmatter-split'
import { oneLine } from './workspace-instructions-body'
import { readRuleFile, ruleLineText } from './workspace-rule-lines'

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

export type WorkspaceRuleFileWriteResult =
  | { ok: true; text: string }
  | { ok: false; error: WorkspaceRuleFileError }

/** `headerComment` is a block scalar's `| # comment`, which sits inside the value range. */
type WhenValue = { value: string; start: number; end: number; headerComment: string }
type WhenLookup = { ok: true; when: WhenValue } | { ok: false; error: WorkspaceRuleFileError }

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

const unreadable = { ok: false, error: 'unterminated-markdown' } as const

/** Whether every bullet of `content` is a live rule line of `text`: the write leaves no rule hidden in a block or comment. */
function readsAllBullets(text: string, content: string): boolean {
  const live = new Set(readRuleFile(text)?.rules.map((rule) => rule.raw.trim()))
  return content
    .split(/\r?\n/)
    .every((line) => ruleLineText(line.trim()) === null || live.has(line.trim()))
}

/** `existing === null` creates the file; otherwise only the `when` value and the content change. */
export function writeWorkspaceRuleFile(
  existing: string | null,
  rule: WorkspaceRuleFile
): WorkspaceRuleFileWriteResult {
  const when = oneLine(rule.when)
  if (when === '') {
    return { ok: false, error: 'missing-when' }
  }
  if (existing === null) {
    const text = `---\nwhen: ${yamlScalar(when)}\n---\n\n${rule.content}`
    return readsAllBullets(text, rule.content) ? { ok: true, text } : unreadable
  }
  const split = splitFrontmatter(existing)
  if (!split) {
    return { ok: false, error: 'missing-frontmatter' }
  }
  const found = locateWhen(split.yaml)
  if (!found.ok) {
    return found
  }
  const current = found.when
  const eol = detectLineEnding(existing)
  if (rule.addLines) {
    const head = split.opening + split.yaml + split.closing
    // A closing fence at the end of the file has no line break: added lines start on their own line.
    const body = split.body === '' && !head.endsWith('\n') ? eol : split.body
    const { next, added } = withLines(body, rule.content, eol)
    if (added.length === 0) {
      return { ok: true, text: existing }
    }
    const text = head + next
    return appendReads(existing, text, added) && readsAllBullets(text, rule.content)
      ? { ok: true, text }
      : unreadable
  }
  // A block scalar's range swallows its last line break; put one back.
  const replaced = split.yaml.slice(current.start, current.end)
  const tail = replaced.endsWith('\n') ? eol : ''
  const yaml =
    current.value === when
      ? split.yaml
      : split.yaml.slice(0, current.start) +
        yamlScalar(when) +
        current.headerComment +
        tail +
        split.yaml.slice(current.end)
  const separator = /^\r?\n/.exec(split.body)?.[0]
  const body =
    split.body.slice(separator?.length ?? 0) === rule.content
      ? split.body
      : `${separator ?? eol}${rule.content}`
  return { ok: true, text: split.opening + yaml + split.closing + body }
}

/** Whether the text is only what Aurox writes for a rule file with no rules: its own frontmatter and blank lines. */
export function isOwnedEmptyRuleFile(text: string): boolean {
  const split = splitFrontmatter(text)
  if (!split || split.body.trim() !== '') {
    return false
  }
  const lf = (value: string): string => value.replace(/\r\n/g, '\n')
  const found = locateWhen(lf(split.yaml))
  return (
    found.ok &&
    lf(split.opening) === '---\n' &&
    /^---\n?$/.test(lf(split.closing)) &&
    lf(split.yaml) === `when: ${yamlScalar(found.when.value)}\n`
  )
}

/** Whether the parser reads `after` as `before` plus the added bullets, and nothing else changed (no block swallowed them). */
function appendReads(before: string, after: string, added: readonly string[]): boolean {
  const was = readRuleFile(before)
  const now = readRuleFile(after)
  const bullets = added.map((line) => line.trim())
  if (!was || !now) {
    return false
  }
  // Lines that are not bullets are the member's prose to place; only bullets are verified.
  if (bullets.some((line) => ruleLineText(line) === null)) {
    return true
  }
  return (
    now.units.map((unit) => unit.text).join('\u0000') ===
    [...was.units.map((unit) => unit.text), ...bullets].join('\u0000')
  )
}

/** The body with each non-blank line of `content` it lacks appended, in order. */
function withLines(body: string, content: string, eol: string): { next: string; added: string[] } {
  const present = new Set(
    readRuleFile(`---\nwhen: x\n---\n${body}`)?.rules.map((rule) => rule.raw.trim())
  )
  const added = content
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '' && !present.has(line.trim()))
  if (added.length === 0) {
    return { next: body, added }
  }
  const base = body === '' || /\r?\n$/.test(body) ? body : body + eol
  return { next: base + added.map((line) => line + eol).join(''), added }
}

function locateWhen(yaml: string): WhenLookup {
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

function yamlScalar(value: string): string {
  return stringify(value, { lineWidth: 0 }).trimEnd()
}
