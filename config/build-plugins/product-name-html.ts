import type { Plugin } from 'vite'
import { FORK_PRODUCT_IDENTITY } from '../../src/shared/app-lifecycle/identity/fork-product-identity'

const PLACEHOLDER = '%ORCA_PRODUCT_NAME%'

/** Static HTML titles take the product name from the identity module, so a rename is one edit. */
export function createProductNameHtmlPlugin(): Plugin {
  return {
    name: 'orca-product-name-html',
    transformIndexHtml: (html) => html.replaceAll(PLACEHOLDER, FORK_PRODUCT_IDENTITY.productName)
  }
}
