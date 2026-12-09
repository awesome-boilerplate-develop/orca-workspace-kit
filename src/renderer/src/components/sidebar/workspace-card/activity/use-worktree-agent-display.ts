import { useShallow } from 'zustand/react/shallow'
import { useAppStore } from '@/store'
import { selectDrawnAgentActivityDisplayMode } from '@/store/appearance/worktree-card-style'

export function useWorktreeAgentDisplay() {
  return useAppStore(
    useShallow((s) => ({
      agentActivityDisplayMode: selectDrawnAgentActivityDisplayMode(s),
      showAgentModels: s.showAgentModels !== false
    }))
  )
}
