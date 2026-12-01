import { app } from 'electron'
import { FORK_PRODUCT_IDENTITY } from '../../shared/app-lifecycle/identity/fork-product-identity'

/** The fork has no update feed; unpackaged builds never update either. */
export function isUpdaterAvailable(): boolean {
  return app.isPackaged && FORK_PRODUCT_IDENTITY.autoUpdateEnabled
}
