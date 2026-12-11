// Fills a Project Setup prompt template: `{{name}}`, `{{#if name}}…{{/if}}` (nestable, no else), `{{> partial}}` on its own line.
// One pass over the template, so a value that contains `{{…}}` is inserted as it is and never expanded.

export type SetupPromptValues = Readonly<Record<string, string | boolean>>
export type SetupPromptPartials = Readonly<Record<string, string>>

const BLOCK_TAG_LINE = /^[ \t]*\{\{\s*(#if\s+([A-Za-z]\w*)|\/if)\s*\}\}[ \t]*$/
const PARTIAL_LINE = /^[ \t]*\{\{>\s*([A-Za-z][\w-]*)\s*\}\}[ \t]*$/
const VALUE_TAG = /\{\{\s*([A-Za-z]\w*)\s*\}\}/g
const MAX_PARTIAL_DEPTH = 3

function expandPartials(template: string, partials: SetupPromptPartials, depth: number): string {
  if (depth > MAX_PARTIAL_DEPTH) {
    throw new Error('Setup prompt partials nest too deeply')
  }
  return template
    .split('\n')
    .map((line) => {
      const name = PARTIAL_LINE.exec(line)?.[1]
      if (name === undefined) {
        if (/\{\{\s*>/.test(line)) {
          throw new Error(`Setup prompt partial must be alone on its line: ${line.trim()}`)
        }
        return line
      }
      const partial = partials[name]
      if (partial === undefined) {
        throw new Error(`Unknown setup prompt partial: ${name}`)
      }
      return expandPartials(partial.replace(/\n$/, ''), partials, depth + 1)
    })
    .join('\n')
}

function valueOf(values: SetupPromptValues, name: string): string | boolean {
  const value = values[name]
  if (value === undefined) {
    throw new Error(`Setup prompt placeholder has no value: ${name}`)
  }
  return value
}

function fillLine(line: string, values: SetupPromptValues): string {
  let out = ''
  let last = 0
  for (const match of line.matchAll(VALUE_TAG)) {
    const name = match[1]
    const value = valueOf(values, name)
    if (typeof value !== 'string') {
      throw new Error(`Setup prompt placeholder is a flag, not text: ${name}`)
    }
    out += line.slice(last, match.index) + value
    last = match.index + match[0].length
  }
  return out + line.slice(last)
}

/** The line without its `{{name}}` tags, to look for tags that are not valid. */
function literalOf(line: string): string {
  return line.replace(VALUE_TAG, '')
}

/** `template` with its partials expanded and its placeholders filled; throws on anything it cannot fill. */
export function renderSetupPromptTemplate(
  template: string,
  values: SetupPromptValues,
  partials: SetupPromptPartials = {}
): string {
  const out: string[] = []
  const open: boolean[] = []
  for (const line of expandPartials(template.replace(/\n$/, ''), partials, 0).split('\n')) {
    const block = BLOCK_TAG_LINE.exec(line)
    if (block) {
      if (block[2] === undefined) {
        if (open.length === 0) {
          throw new Error('Setup prompt has {{/if}} without {{#if}}')
        }
        open.pop()
      } else {
        const flag = valueOf(values, block[2])
        const shown = flag === true || (typeof flag === 'string' && flag !== '')
        open.push(shown && open.every(Boolean))
      }
      continue
    }
    if (open.every(Boolean)) {
      if (/\{\{|\}\}/.test(literalOf(line))) {
        throw new Error(`Setup prompt has a malformed tag: ${line.trim()}`)
      }
      out.push(fillLine(line, values))
    }
  }
  if (open.length > 0) {
    throw new Error('Setup prompt has {{#if}} without {{/if}}')
  }
  return out.join('\n')
}
