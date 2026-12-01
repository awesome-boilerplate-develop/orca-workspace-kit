import { useEffect, useState } from 'react'

// Plan revisions already announced, across remounts of the step (returning to Start does not repeat one).
const announced = new Set<string>()

/**
 * Text for a stable polite live region (3.10): each new plan revision (`key`, e.g. launch and signature) is announced
 * once. The region starts empty and the message lands a moment later, so assistive technology hears a change even
 * when the region mounts with a plan already there or the wording repeats a previous revision's.
 */
export function usePlanAnnouncement(key: string | null, message: string): string {
  const [text, setText] = useState('')
  useEffect(() => {
    if (!key || announced.has(key)) {
      return undefined
    }
    setText('')
    const timer = setTimeout(() => {
      announced.add(key)
      setText(message)
    }, 150)
    return () => clearTimeout(timer)
  }, [key, message])
  return text
}
