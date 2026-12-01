#!/usr/bin/env node
// Refuse packaging targets this product does not ship yet, before any build step mutates anything.
import {
  isForkSupportedPlatform,
  UNSUPPORTED_PLATFORM_MESSAGE
} from '../../../src/shared/app-lifecycle/identity/fork-product-identity.ts'

const platform = process.argv[2]
if (!isForkSupportedPlatform(platform)) {
  console.error(`[build] ${platform} packaging: ${UNSUPPORTED_PLATFORM_MESSAGE}`)
  process.exit(1)
}
