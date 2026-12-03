import { access, mkdir, writeFile } from 'node:fs/promises'
import { posix, win32 } from 'node:path'
import { isWindowsAbsolutePathLike } from '../../../../shared/file-access/cross-platform-path'
import { toHostFilesystemPath } from '../../../filesystem/host-tree-removal'
import { FORK_PRODUCT_IDENTITY } from '../../../../shared/app-lifecycle/identity/fork-product-identity'

// A sibling file in Orca's own `.orca-preparing/` folder: the checkout, its Git registration and lock stay as they were.
const PRESERVED_SUFFIX = '.orca-preserved'

function markerPath(preparedPath: string): string {
  return `${preparedPath.replace(/[\\/]+$/, '')}${PRESERVED_SUFFIX}`
}

/** Deregister-only removal kept this prepared checkout: no later stale cleanup may reclaim it, re-add included. */
export async function markPreparationPreserved(preparedPath: string): Promise<void> {
  const marker = markerPath(preparedPath)
  const paths = isWindowsAbsolutePathLike(marker) ? win32 : posix
  await mkdir(toHostFilesystemPath(paths.dirname(marker)), { recursive: true })
  await writeFile(
    toHostFilesystemPath(marker),
    `${FORK_PRODUCT_IDENTITY.productName} kept this prepared checkout when its project was removed; ${FORK_PRODUCT_IDENTITY.productName} will not delete it.\n`
  )
}

export async function isPreparationPreserved(preparedPath: string): Promise<boolean> {
  try {
    await access(toHostFilesystemPath(markerPath(preparedPath)))
    return true
  } catch {
    return false
  }
}
