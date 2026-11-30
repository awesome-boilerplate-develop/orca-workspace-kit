import type { AppState } from '@/store/types'
import { APP_RAIL_AVAILABLE } from '../../../shared/workflow/workflow-fork-surfaces'

/**
 * The Activity Center inbox (a rail button with its dot, the inbox list, and jumps to a workspace leaving it):
 * requires both the experimental Activity Center and experimental App rail settings.
 */
export function selectActivityInboxEnabled(state: Pick<AppState, 'settings'>): boolean {
  return (
    APP_RAIL_AVAILABLE &&
    state.settings?.experimentalActivityCenter === true &&
    state.settings?.experimentalAppRail === true
  )
}
