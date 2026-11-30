/** Whether a clone can go into its folder; `taken` suggests a free name beside it. */
export type CloneTargetCheck =
  | { status: 'free'; folderName: string }
  | {
      status: 'taken'
      folderName: string
      reason: 'other-repository' | 'not-empty'
      suggestedFolderName: string | null
    }

export type CloneTargetArgs = {
  url: string
  destination: string
  folderName?: string
  /** `git clone --branch`; the remote's default branch when absent. */
  branch?: string
  /** Tags this clone's progress events so concurrent clones never show each other's phases. */
  progressId?: string
}

/** A branch name safe to pass to `git clone --branch` (no option look-alike, no ref-format breakers). */
export function cloneBranchError(branch: string): string | null {
  if (
    branch === '' ||
    branch.startsWith('-') ||
    branch.startsWith('/') ||
    branch.endsWith('/') ||
    branch.endsWith('.') ||
    branch.endsWith('.lock') ||
    branch.includes('..') ||
    branch.includes('@{') ||
    // oxlint-disable-next-line no-control-regex -- control characters are exactly what Git refuses.
    /[\x00-\x20\x7f~^:?*[\\]/.test(branch)
  ) {
    return `Not a valid branch name: ${branch}`
  }
  return null
}

/** The `--branch` argv for a validated branch; throws on an unsafe one. */
export function cloneBranchArgs(branch: string | undefined): string[] {
  if (branch === undefined) {
    return []
  }
  const error = cloneBranchError(branch)
  if (error) {
    throw new Error(error)
  }
  return ['--branch', branch]
}
