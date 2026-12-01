// The root AGENTS.md as the rules prompt quotes it (3.5): numbered lines within line, byte and length bounds.

/** AGENTS.md quoted into the rules prompt: lines, bytes and line length are bounded; the agent reads the rest. */
const MAX_AGENTS_MD_LINES = 400
const MAX_AGENTS_MD_BYTES = 48 * 1024
const MAX_AGENTS_MD_LINE_CHARS = 500
/** Numbered AGENTS.md lines within the line, byte and per-line bounds; `complete` is false when anything was cut. */
export function numberedAgentsMd(text: string): {
  text: string
  complete: boolean
  lineCount: number
} {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const width = String(Math.min(lines.length, MAX_AGENTS_MD_LINES)).length
  const encoder = new TextEncoder()
  const numbered: string[] = []
  let bytes = 0
  let complete = lines.length <= MAX_AGENTS_MD_LINES
  for (const [index, line] of lines.slice(0, MAX_AGENTS_MD_LINES).entries()) {
    const shown =
      line.length > MAX_AGENTS_MD_LINE_CHARS ? `${line.slice(0, MAX_AGENTS_MD_LINE_CHARS)} …` : line
    complete &&= shown === line
    const row = `${String(index + 1).padStart(width)} | ${shown}`
    bytes += encoder.encode(row).length + 1
    if (bytes > MAX_AGENTS_MD_BYTES) {
      complete = false
      break
    }
    numbered.push(row)
  }
  return { text: numbered.join('\n'), complete, lineCount: lines.length }
}
