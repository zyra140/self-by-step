import { useEffect } from 'react'

// How long the bar stays on screen.
const UNDO_TIME_MS = 5000

// A small bar at the bottom of the screen after a log change, e.g. "Woda: zapisano 1500 ml · Cofnij".
// It closes itself after UNDO_TIME_MS. The parent gives it a new `key` for every change,
// so the timer starts again from zero when the next change replaces the message.
//   text   - what was changed
//   onUndo - the "Cofnij" button was pressed
//   onClose - the time is up
export default function UndoToast({ text, onUndo, onClose }) {
  useEffect(() => {
    const timer = setTimeout(onClose, UNDO_TIME_MS)
    return () => clearTimeout(timer) // cleanup: the bar was closed earlier or replaced
  }, [onClose])

  return (
    <div className="toast">
      <span className="toast__text">{text}</span>
      <button type="button" className="toast__action" onClick={onUndo}>
        Cofnij
      </button>
    </div>
  )
}
