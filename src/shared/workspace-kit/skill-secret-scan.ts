// The early guard for copied skills and subagents (spec 3.6b "Chặn bí mật"): obvious secret shapes only. Never returns
// the matched text, only where it is, so a value cannot leak into the UI, a log or a session.

const PRIVATE_KEY_BLOCK = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/
const TOKEN_SHAPES = [
  /\bgh[pousr]_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/
]
// `password=value`, `token: value`, `secret: value`; a value that is a placeholder or a reference is not a secret.
const ASSIGNMENT =
  /(?:^|[^A-Za-z0-9])(?:password|passwd|secret|token|api[_-]?key|access[_-]?key|client[_-]?secret)[A-Za-z0-9_-]*["']?\s*[:=]\s*["']?([^\s"'`]{8,})/i
const PLACEHOLDER_VALUE =
  /^(?:[<{$%[(*.]|x{3,}|\*+|\.{3}|changeme|change-me|your[-_]|example|dummy|placeholder|redacted|none|null|true|false)/i

/** The 1-based line of the first secret-looking text, or null. */
export function findSecretLine(text: string): number | null {
  const lines = text.split(/\r?\n/)
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    if (PRIVATE_KEY_BLOCK.test(line) || TOKEN_SHAPES.some((shape) => shape.test(line))) {
      return index + 1
    }
    const value = ASSIGNMENT.exec(line)?.[1]
    if (value !== undefined && !PLACEHOLDER_VALUE.test(value)) {
      return index + 1
    }
  }
  return null
}

/** UTF-8 text without NUL bytes, or null for a binary file (nothing to scan). */
export function decodeScannableText(bytes: Uint8Array): string | null {
  if (bytes.includes(0)) {
    return null
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}
