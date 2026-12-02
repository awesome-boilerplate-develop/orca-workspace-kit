// Applies the difference between two renderings of a generated block to the lines the file actually holds, so the
// member's own lines in it (prose, headings, spacing, line endings) stay byte for byte and an unchanged block is
// never rewritten.
const MAX_CELLS = 4_000_000

/** `from[i]` ↔ `to[j]` pairs of one longest common subsequence, as `from index → to index` (-1: no pair). */
function alignLines(from: readonly string[], to: readonly string[]): Int32Array | null {
  if ((from.length + 1) * (to.length + 1) > MAX_CELLS) {
    return null
  }
  const width = to.length + 1
  const table = new Uint32Array((from.length + 1) * width)
  for (let i = from.length - 1; i >= 0; i--) {
    for (let j = to.length - 1; j >= 0; j--) {
      table[i * width + j] =
        from[i] === to[j]
          ? table[(i + 1) * width + j + 1] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + j + 1])
    }
  }
  const pairs = new Int32Array(from.length).fill(-1)
  let i = 0
  let j = 0
  while (i < from.length && j < to.length) {
    if (from[i] === to[j]) {
      pairs[i++] = j++
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
      i++
    } else {
      j++
    }
  }
  return pairs
}

export type BlockLinesDiff = {
  /** Indexes of `before` the change removes. */
  removed: Set<number>
  /** Lines the change adds, by the `before` index they follow (-1: at the top). */
  added: Map<number, string[]>
}

/** What turns `before` into `after`; null when the blocks are too large to compare. */
export function diffBlockLines(
  before: readonly string[],
  after: readonly string[]
): BlockLinesDiff | null {
  const pairs = alignLines(before, after)
  if (!pairs) {
    return null
  }
  const removed = new Set<number>()
  const added = new Map<number, string[]>()
  const addAfter = (index: number, line: string): void => {
    added.set(index, [...(added.get(index) ?? []), line])
  }
  let next = 0
  let last = -1
  before.forEach((_line, index) => {
    if (pairs[index] === -1) {
      removed.add(index)
    } else {
      for (; next < pairs[index]; next++) {
        addAfter(last, after[next])
      }
      next = pairs[index] + 1
    }
    last = index
  })
  for (; next < after.length; next++) {
    addAfter(last, after[next])
  }
  return { removed, added }
}

/** `before` with only the diff's additions applied: the state between writing new lines and dropping old ones. */
export function withBlockLineAdditions(before: readonly string[], diff: BlockLinesDiff): string[] {
  return [
    ...(diff.added.get(-1) ?? []),
    ...before.flatMap((line, index) => [line, ...(diff.added.get(index) ?? [])])
  ]
}

const splitRawLines = (text: string): string[] => text.match(/[^\n]*\n|[^\n]+$/g) ?? []
const lineBody = (raw: string): string => raw.replace(/\r?\n$/, '')

/**
 * `existing` (the block's inner text, line breaks kept) with the change from `before` to `after` applied: removed
 * lines are dropped where they are found, added lines go after the line they followed, every other line keeps its own
 * bytes. A removal whose line is not there, or an addition already in place, is skipped. Null when it cannot be done.
 */
export function patchBlockText(
  existing: string,
  before: readonly string[],
  after: readonly string[],
  eol: string
): string | null {
  const diff = diffBlockLines(before, after)
  const raw = splitRawLines(existing)
  const current = raw.map(lineBody)
  const found = diff ? alignLines(before, current) : null
  if (!diff || !found) {
    return null
  }
  const slotAfter = (index: number): number => {
    for (let at = index; at >= 0; at--) {
      if (found[at] !== -1) {
        return found[at]
      }
    }
    return -1
  }
  const dropped = new Set(
    [...diff.removed].flatMap((index) => (found[index] === -1 ? [] : [found[index]]))
  )
  const inserts = new Map<number, string[]>()
  for (const [index, lines] of diff.added) {
    const slot = slotAfter(index)
    const there = current.slice(slot + 1, slot + 1 + lines.length)
    if (there.length !== lines.length || there.some((line, at) => line !== lines[at])) {
      inserts.set(slot, [...(inserts.get(slot) ?? []), ...lines])
    }
  }
  const lineOut = (lines: readonly string[] | undefined): string[] =>
    (lines ?? []).map((line) => line + eol)
  return [
    ...lineOut(inserts.get(-1)),
    ...raw.flatMap((line, at) => [...(dropped.has(at) ? [] : [line]), ...lineOut(inserts.get(at))])
  ].join('')
}
