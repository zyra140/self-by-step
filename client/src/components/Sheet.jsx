import { useLayoutEffect, useRef } from 'react'

// A window over the page: a sheet sliding up from the bottom on phones, a small window on wider screens.
// It is a native <dialog> opened with showModal(): the browser keeps the keyboard focus inside it,
// closes it with Esc and gives the focus back to the previous element afterwards.
// The content must have a title: <h2 id="sheet-title" className="sheet__title" tabIndex={-1}>.
//   onClose - the user closed the window (Esc or a click outside it)
export default function Sheet({ onClose, children }) {
  const dialogRef = useRef(null)

  // Open the window when the component appears, close it when it disappears (e.g. after saving).
  // useLayoutEffect: the cleanup runs before the element is removed, so the focus goes back properly.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    // The page behind the window must not scroll (index.css, .has-sheet). On phones it is also pinned in place,
    // which loses its scroll position, so the position is remembered here and set again after closing.
    const root = document.documentElement
    const scrollY = window.scrollY
    root.style.setProperty('--page-top', `${-scrollY}px`)
    root.classList.add('has-sheet')
    dialog.showModal()
    // The browser focuses the first button, and Safari then draws a ring around it, as if it was chosen.
    // The title gets the focus instead: it is read out, and Tab goes to the first button.
    dialog.querySelector('#sheet-title').focus()
    return () => {
      if (dialog.open) dialog.close()
      root.classList.remove('has-sheet')
      window.scrollTo(0, scrollY)
    }
  }, [])

  // A click on the dimmed background (outside the sheet's content) closes the sheet.
  function handleClick(event) {
    if (event.target === dialogRef.current) onClose()
  }

  // The browser's "close" event (Esc). It arrives a moment after the dialog closed, so it is ignored
  // when the dialog is open again (in development React runs the effect above twice: open, close, open).
  function handleClose() {
    if (!dialogRef.current.open) onClose()
  }

  return (
    <dialog ref={dialogRef} className="sheet" aria-labelledby="sheet-title" onClose={handleClose} onClick={handleClick}>
      <div className="sheet__content">
        <span className="sheet__handle" aria-hidden="true" />
        {children}
      </div>
    </dialog>
  )
}
