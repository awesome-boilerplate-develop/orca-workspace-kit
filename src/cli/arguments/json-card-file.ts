import { readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { z } from 'zod'
import { parseJsonCard, type JsonCardParse } from '../../shared/schema/json-card-parse'
import { RuntimeClientError } from '../runtime/connection/types'

/** UTF-8 by default; a UTF-16 byte-order mark (PowerShell 5's `>` writes one) is decoded too. Null: not text. */
function decodeCardBytes(bytes: Buffer): string | null {
  const encoding =
    bytes[0] === 0xff && bytes[1] === 0xfe
      ? 'utf-16le'
      : bytes[0] === 0xfe && bytes[1] === 0xff
        ? 'utf-16be'
        : 'utf-8'
  try {
    // Fatal: a truncated or mis-encoded file is reported as not valid JSON, never as a decoder error.
    return new TextDecoder(encoding, { fatal: true, ignoreBOM: false }).decode(bytes)
  } catch {
    return null
  }
}

/**
 * Reads a JSON card an agent wrote and checks it locally (no runtime call). `shownPath` is how the problems name
 * the file, `file: field.path: message`, so the agent finds the field as typed.
 */
export async function checkJsonCardFile<T>(
  path: string,
  schema: z.ZodType<T>,
  shownPath = path,
  /** Larger files are refused before they are read (the setup drafts' cap). */
  maxBytes?: number
): Promise<{ result: JsonCardParse<T>; problems: string[] }> {
  if (maxBytes !== undefined) {
    const size = await stat(resolve(path)).then(
      (stats) => stats.size,
      () => null
    )
    if (size !== null && size > maxBytes) {
      const message = `larger than ${Math.floor(maxBytes / 1024)} KiB; keep the file smaller`
      return {
        result: { ok: false, notJson: false, issues: [{ field: 'value', message }] },
        problems: [`${shownPath}: value: ${message}`]
      }
    }
  }
  const bytes = await readFile(resolve(path)).catch(() => {
    throw new RuntimeClientError('invalid_argument', `Can't read ${shownPath}.`)
  })
  const text = decodeCardBytes(bytes)
  const result: JsonCardParse<T> =
    text === null
      ? {
          ok: false,
          notJson: true,
          issues: [{ field: 'value', message: 'not valid JSON (not UTF-8 or UTF-16 text)' }]
        }
      : parseJsonCard(text, schema)
  return {
    result,
    problems: result.ok
      ? []
      : result.issues.map((issue) => `${shownPath}: ${issue.field}: ${issue.message}`)
  }
}

/** The --file JSON, checked here so a mistake names the field rather than failing on the host. */
export async function readCardFile<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  const { result, problems } = await checkJsonCardFile(path, schema)
  if (result.ok) {
    return result.value
  }
  throw new RuntimeClientError(
    'invalid_argument',
    result.notJson ? `${path} is not valid JSON.` : (problems[0] ?? `${path}: value: invalid`)
  )
}
