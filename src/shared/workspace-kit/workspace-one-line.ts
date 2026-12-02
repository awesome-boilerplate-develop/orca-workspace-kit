/** Line breaks (all kinds) with the spacing around them become one space; the ends are trimmed. */
export function oneLine(value: string): string {
  return value
    .replace(/[\0\uFEFF]/g, '')
    .replace(/[ \t]*[\r\n\u0085\u2028\u2029][ \t\r\n\u0085\u2028\u2029]*/g, ' ')
    .trim()
}
