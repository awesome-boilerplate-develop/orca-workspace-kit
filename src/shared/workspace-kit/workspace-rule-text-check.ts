import { oneLine } from './workspace-one-line'

// What the setup agent's rule-plan check says about a rule's text. It runs in the plain-Node CLI, which ships no Markdown
// parser, so it is pattern based: a hint for the agent, while the writer (ruleLineSource) keeps any text safe.

/** Code spans blanked out, so what sits in backticks is never flagged. */
function outsideCode(text: string): string {
  return text.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (span) => ' '.repeat(span.length))
}

const AUTOLINK_RE = /^<[A-Za-z][A-Za-z0-9+.-]{1,31}:[^\s<>]*>/
const HTML_RE = /<(?:!--|[?!]|\/[A-Za-z][A-Za-z0-9-]*\s*>|[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?\/?>)/g

function bareHtml(text: string): string | null {
  const plain = outsideCode(text)
  for (const match of plain.matchAll(HTML_RE)) {
    const at = match.index
    const slashes = /\\*$/.exec(plain.slice(0, at))?.[0].length ?? 0
    if (slashes % 2 === 0 && !AUTOLINK_RE.test(plain.slice(at))) {
      return text.slice(at, at + match[0].length).slice(0, 40)
    }
  }
  return null
}

const ABSOLUTE_URL_RE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i
const LINK_RE = /\[[^\]]*\]\(\s*<?([^)\s>]*)/g
const REFERENCE_RE = /\[[^\]]*\]\[[^\]]*\]|\[\^[^\]]+\]/

function namesPlaceInFile(text: string): boolean {
  const plain = outsideCode(text)
  return (
    REFERENCE_RE.test(plain) ||
    [...plain.matchAll(LINK_RE)].some((match) => !ABSOLUTE_URL_RE.test(match[1]))
  )
}

const BLOCK_START_RE =
  /^(?:#{1,6}(?:\s|$)|>|[-*+](?:\s|$)|\d{1,9}[.)](?:\s|$)|`{3}|~{3}|(?:[-*_]\s*){3,}$|=+\s*$|\|)/

/** A fix hint for a `when` line: plain text on one line, so any HTML in it would show as nothing. */
export function ruleWhenProblem(when: string): string | null {
  const html = bareHtml(oneLine(when))
  return html === null
    ? null
    : `"${html}" is read as HTML and hidden in Markdown: wrap it in backticks or reword it`
}

/** A fix hint for a rule text that would not read as exactly one plain line of text, or null when it does. */
export function ruleTextProblem(text: string): string | null {
  const line = oneLine(text)
  const html = bareHtml(line)
  if (html !== null) {
    return `"${html}" is read as HTML and hidden in Markdown: wrap it in backticks (for example \`bun run <script>\`) or reword it`
  }
  if (namesPlaceInFile(line)) {
    return 'has a relative link, image or reference: use a doc-link item or an absolute URL instead'
  }
  return BLOCK_START_RE.test(line)
    ? 'does not read as one plain line of Markdown text: do not start it with #, >, -, a number and a dot, or a code fence'
    : null
}
