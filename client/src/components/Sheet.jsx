import { useLayoutEffect, useRef } from 'react'

// The sheet closes when it was pulled down at least this far (in px); after a shorter pull it goes back.
const CLOSE_DISTANCE = 80
// The parts the sheet can be pulled by. The rest of it scrolls (index.css: touch-action).
const PULL_AREA = '.sheet__handle, .sheet__title, .sheet__header'

// A window over the page: a sheet sliding up from the bottom on phones, a small window on wider screens.
// It is a native <dialog> opened with showModal(): the browser keeps the keyboard focus inside it,
// closes it with Esc and gives the focus back to the previous element afterwards.
// The content must have a title: <h2 id="sheet-title" className="sheet__title" tabIndex={-1}>.
//   onClose - the user closed the window (Esc, a click outside it, or pulling it down by its top on a phone)
export default function Sheet({ onClose, children }) {
  const dialogRef = useRef(null)
  const pullStart = useRef(null) // where the finger touched the top of the sheet; null = not pulling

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

  // Pulling the sheet down with a finger: it follows the finger, then closes or goes back.
  // Only touch: with a mouse there is a button, Esc and a click outside.
  function handlePointerDown(event) {
    if (event.pointerType !== 'touch' || !event.isPrimary || !event.target.closest(PULL_AREA)) return
    pullStart.current = event.clientY
    event.currentTarget.setPointerCapture(event.pointerId) // keeps the events coming when the finger leaves the sheet
    dialogRef.current.style.transition = 'none'
  }

  function handlePointerMove(event) {
    if (pullStart.current === null) return
    dialogRef.current.style.transform = `translateY(${Math.max(0, event.clientY - pullStart.current)}px)`
  }

  function handlePointerEnd(event) {
    if (pullStart.current === null) return
    const distance = event.clientY - pullStart.current
    pullStart.current = null
    const { style } = dialogRef.current
    style.transition = '' // the rest of the way is animated (index.css)
    if (event.type === 'pointerup' && distance >= CLOSE_DISTANCE) {
      style.transform = 'translateY(100%)'
      setTimeout(onClose, 200) // after the sheet slid out, the same time as in index.css
    } else {
      style.transform = ''
    }
  }

  return (
    <dialog ref={dialogRef} className="sheet" aria-labelledby="sheet-title" onClose={handleClose} onClick={handleClick}>
      <div
        className="sheet__content"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <span className="sheet__handle" aria-hidden="true" />
        {children}
      </div>
    </dialog>
  )
}
