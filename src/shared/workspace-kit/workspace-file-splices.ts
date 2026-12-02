/** One exact byte range of a file's text replaced; `was` is what the range held when the edit was planned. */
export type FileSplice = { start: number; end: number; was: string; text: string }

/** The text with every splice applied, or null when a range does not hold its `was` text or two ranges overlap. */
export function applyFileSplices(existing: string, splices: readonly FileSplice[]): string | null {
  const ordered = [...splices].sort((a, b) => a.start - b.start || a.end - b.end)
  let out = ''
  let cursor = 0
  for (const splice of ordered) {
    if (
      splice.start < cursor ||
      splice.end < splice.start ||
      splice.end > existing.length ||
      existing.slice(splice.start, splice.end) !== splice.was
    ) {
      return null
    }
    out += existing.slice(cursor, splice.start) + splice.text
    cursor = splice.end
  }
  return out + existing.slice(cursor)
}

/** `later` planned against the text before `applied`, moved to where its ranges sit in the text after it. */
export function rebaseFileSplices(
  later: readonly FileSplice[],
  applied: readonly FileSplice[]
): FileSplice[] | null {
  const moved: FileSplice[] = []
  for (const splice of later) {
    let shift = 0
    for (const done of applied) {
      if (done.end <= splice.start) {
        shift += done.text.length - (done.end - done.start)
      } else if (done.start < splice.end) {
        return null
      }
    }
    moved.push({ ...splice, start: splice.start + shift, end: splice.end + shift })
  }
  return moved
}
