import Sheet from './Sheet.jsx'

// Asks before an action that is hard to undo. Used instead of window.confirm(): a phone browser can block
// the system window, and then the button seems to do nothing (found in the manual tests, step 11b).
//   confirmLabel - the text of the main button, says what will happen, e.g. "Usuń wpłatę"
//   isDanger     - true = something will be deleted (red button)
export default function ConfirmSheet({ title, text, confirmLabel, isDanger = false, onConfirm, onCancel }) {
  return (
    <Sheet onClose={onCancel}>
      <h2 id="sheet-title" className="sheet__title" tabIndex={-1}>{title}</h2>
      {text && <p>{text}</p>}
      <div className="sheet__actions">
        <button type="button" className={`button button--block${isDanger ? ' button--danger' : ''}`} onClick={onConfirm}>
          {confirmLabel}
        </button>
        <button type="button" className="button button--outline button--block" onClick={onCancel}>
          Anuluj
        </button>
      </div>
    </Sheet>
  )
}
