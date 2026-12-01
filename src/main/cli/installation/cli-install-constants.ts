import { FORK_PRODUCT_IDENTITY } from '../../../shared/app-lifecycle/identity/fork-product-identity'

// PATH installs use the fork's own names so the user's real `orca` / `orca-dev` are never replaced.
export const PATH_COMMAND_NAME = FORK_PRODUCT_IDENTITY.pathCommandName
export const DEV_PATH_COMMAND_NAME = FORK_PRODUCT_IDENTITY.devPathCommandName
export const DEFAULT_MAC_COMMAND_PATH = `/usr/local/bin/${PATH_COMMAND_NAME}`
/** The dev launcher's file name inside the dev profile, not a PATH command. */
export const DEV_COMMAND_NAME = 'orca-dev'
export const DEV_LAUNCHER_DIR = ['cli', 'bin'] as const
// Cold PowerShell start plus the WM_SETTINGCHANGE broadcast exceeded 5 s on low-spec machines.
export const WINDOWS_PATH_WRITE_TIMEOUT_MS = 15_000
