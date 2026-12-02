import { detectLineEnding } from './marked-block'
import { splitFrontmatter } from './markdown-frontmatter-split'
import { oneLine } from './workspace-one-line'
import { normalizeBulletLines } from './workspace-rule-line-text'
import type { WorkspaceRuleFile, WorkspaceRuleFileError } from './workspace-rule-file-when'
import { locateWhen, yamlScalar } from './workspace-rule-file-when'
import { readRuleFile, ruleLineText } from './workspace-rule-lines'

export { readWorkspaceRuleFile } from './workspace-rule-file-when'
export type {
  WorkspaceRuleFile,
  WorkspaceRuleFileError,
  WorkspaceRuleFileReadResult
} from './workspace-rule-file-when'

export type WorkspaceRuleFileWriteResult =
  | { ok: true; text: string }
  | { ok: false; error: WorkspaceRuleFileError }

const unreadable = { ok: false, error: 'unterminated-markdown' } as const

/** Whether every bullet of `content` is a live rule line of `text`: the write leaves no rule hidden in a block or comment. */
function readsAllBullets(text: string, content: string): boolean {
  const live = new Set(readRuleFile(text)?.rules.map((rule) => rule.raw.trim()))
  return content
    .split(/\r?\n/)
    .every((line) => ruleLineText(line.trim()) === null || live.has(line.trim()))
}

/**
 * `existing === null` creates the file; otherwise only the `when` value and the content change. The bullets Aurox adds
 * are normalized so they read as live rule lines; a refusal is only about what the file already holds.
 */
export function writeWorkspaceRuleFile(
  existing: string | null,
  rule: WorkspaceRuleFile
): WorkspaceRuleFileWriteResult {
  const when = oneLine(rule.when)
  if (when === '') {
    return { ok: false, error: 'missing-when' }
  }
  if (existing === null) {
    const written = (strong: boolean): WorkspaceRuleFileWriteResult => {
      const content = normalizeBulletLines(rule.content, strong)
      const text = `---\nwhen: ${yamlScalar(when)}\n---\n\n${content}`
      return readsAllBullets(text, content) ? { ok: true, text } : unreadable
    }
    const light = written(false)
    return light.ok ? light : written(true)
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
    const added = (strong: boolean): WorkspaceRuleFileWriteResult | null => {
      const content = normalizeBulletLines(rule.content, strong)
      const lines = withLines(body, content, eol)
      if (lines.added.length === 0) {
        return { ok: true, text: existing }
      }
      const text = head + lines.next
      return appendReads(existing, text, lines.added) && readsAllBullets(text, content)
        ? { ok: true, text }
        : null
    }
    return added(false) ?? added(true) ?? unreadable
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
