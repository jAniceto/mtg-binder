import { useEffect, useRef } from 'react'

// Calls onEscape when Escape is pressed anywhere on the page, so a dialog
// closes even when focus is still on the button that opened it.
export function useEscapeKey(onEscape) {
  const callback = useRef(onEscape)
  useEffect(() => {
    callback.current = onEscape
  })
  useEffect(() => {
    function handle(e) {
      if (e.key === 'Escape' && !e.defaultPrevented) callback.current()
    }
    document.addEventListener('keydown', handle)
    return () => document.removeEventListener('keydown', handle)
  }, [])
}
