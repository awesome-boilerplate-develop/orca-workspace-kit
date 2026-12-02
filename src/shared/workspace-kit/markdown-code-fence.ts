const FENCE_RE = /^ {0,3}(`{3,}|~{3,})/
// A closing fence carries nothing but whitespace; "``` text" inside a block does not close it.
const CLOSING_FENCE_RE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/

/** Feed lines in order; returns true for fence lines and lines inside a fenced code block. */
export function createCodeFenceTracker(): ((line: string) => boolean) & { isOpen: () => boolean } {
  let open: string | null = null
  const track = (line: string): boolean => {
    if (open) {
      const closing = CLOSING_FENCE_RE.exec(line)?.[1]
      if (closing && closing[0] === open[0] && closing.length >= open.length) {
        open = null
      }
      return true
    }
    const marker = FENCE_RE.exec(line)?.[1]
    if (marker) {
      open = marker
      return true
    }
    return false
  }
  return Object.assign(track, { isOpen: () => open !== null })
}
