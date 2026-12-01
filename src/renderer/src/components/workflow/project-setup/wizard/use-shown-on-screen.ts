import { useEffect, useState } from 'react'

/**
 * Whether the element is laid out on screen; a workspace tab switched away keeps its views mounted but hidden.
 * False until the first observation, so a hidden copy never acts as the shown one.
 */
export function useShownOnScreen(ref: React.RefObject<HTMLElement | null>): boolean {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!node) {
      return
    }
    if (typeof IntersectionObserver === 'undefined') {
      setShown(true)
      return
    }
    const observer = new IntersectionObserver((entries) =>
      setShown(entries.at(-1)?.isIntersecting ?? false)
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref])
  return shown
}
