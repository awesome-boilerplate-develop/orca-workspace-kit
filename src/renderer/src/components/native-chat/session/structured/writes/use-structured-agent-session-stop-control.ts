import { useEffect } from 'react'
import { structuredAgentSessionStopControl } from '../../../../../../../shared/agent-session/view/structured-agent-session-stop-control'
import { registerStructuredSessionStop } from '@/lib/agent-session/owned/owned-agent-session-stop-turn'

type StopControlInput = Parameters<typeof structuredAgentSessionStopControl>[0]

/** The session's Stop control, also published so a strip outside the chat can press the same Stop. */
export function useStructuredAgentSessionStopControl(
  sessionId: string,
  input: StopControlInput
): ReturnType<typeof structuredAgentSessionStopControl> {
  const control = structuredAgentSessionStopControl(input)
  const { canStop, stop } = control
  useEffect(() => {
    registerStructuredSessionStop(sessionId, canStop ? () => void stop() : null)
    return () => registerStructuredSessionStop(sessionId, null)
  }, [sessionId, canStop, stop])
  return control
}
