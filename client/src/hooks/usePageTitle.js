import { useEffect } from 'react'

// Sets the title of the browser tab, e.g. "Historia – Self by Step". The app never reloads the page when
// the screen changes, so without this every screen would keep the title from index.html (WCAG 2.4.2).
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} – Self by Step` : 'Self by Step'
  }, [title])
}
