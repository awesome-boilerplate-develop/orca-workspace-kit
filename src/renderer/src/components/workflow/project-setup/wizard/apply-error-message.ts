import type { Translate } from '@/i18n/use-translate'

// The host reports a refused write as `<file>: <code>`; a member reads a sentence, never the code.
const FAILURE_RE = /^.+?: ([a-z]+(?:-[a-z]+)+)(?: \(.*\))?$/

/** The file holds content Aurox did not write and cannot change safely: the file stays as it is and setup goes on. */
const LEFT_AS_IS = new Set([
  'unterminated-markdown',
  'missing-frontmatter',
  'invalid-yaml',
  'unterminated-block',
  'duplicate-block',
  'marker-in-content',
  'invalid-config',
  'unsupported-schema-version'
])

const failureCode = (error: string): string | undefined => FAILURE_RE.exec(error)?.[1]

export function isFileLeftAsIs(error: string): boolean {
  const code = failureCode(error)
  return code !== undefined && LEFT_AS_IS.has(code)
}

export function applyErrorMessage(error: string, t: Translate): string {
  const code = failureCode(error)
  if (code !== undefined && LEFT_AS_IS.has(code)) {
    return t(
      'workflow.setup.run.error.leftAsIs',
      "Aurox left this file as it is: it has content Aurox can't change safely. The rest of setup went on."
    )
  }
  if (code === 'missing-when') {
    return t(
      'workflow.setup.run.error.missingWhen',
      "This rule file has no “when to apply” text, so Aurox didn't write it. Add it on the Rules step and try again."
    )
  }
  if (code === 'stale-edit' || code === 'missing-file') {
    return t(
      'workflow.setup.run.error.changedOnDisk',
      'This file changed since Review, so Aurox left it as it is. Go back to Review and apply again.'
    )
  }
  return error
}
