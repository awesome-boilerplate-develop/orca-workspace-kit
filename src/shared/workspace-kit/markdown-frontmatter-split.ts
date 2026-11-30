/** A Markdown file cut at its YAML frontmatter fences; the four parts concatenate to the original. */
export type FrontmatterSplit = {
  /** Optional BOM, the opening `---` and its line break. */
  opening: string
  /** Raw YAML between the fences, including its final line break. */
  yaml: string
  /** The closing `---` line and its line break, if any. */
  closing: string
  body: string
}

const FRONTMATTER_RE = /^(﻿?---[ \t]*\r?\n)((?:[\s\S]*?\r?\n)??)(---[ \t]*(?:\r?\n|$))/

export function splitFrontmatter(text: string): FrontmatterSplit | null {
  const match = FRONTMATTER_RE.exec(text)
  if (!match) {
    return null
  }
  return {
    opening: match[1],
    yaml: match[2],
    closing: match[3],
    body: text.slice(match[0].length)
  }
}
