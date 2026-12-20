import { useState } from 'react'

// "Wrzuć całość" and "Inna kwota" buttons of the money jar, with the form for another amount
// (a part of toDeposit, at most toDeposit: the server refuses more with 409). Nothing is shown when
// nothing is due. Used by the small card on Today and by the /jar page. deposit(amount) comes from
// useJar and resolves to true when the deposit was saved.
// children: shown instead of "Inna kwota" (the card on Today has the "Za co?" button there).
export default function JarDeposit({ toDeposit, isBusy, deposit, children }) {
  const [isCustomOpen, setIsCustomOpen] = useState(false)
  const [customAmount, setCustomAmount] = useState('')

  async function handleCustomSubmit(event) {
    event.preventDefault()
    if (await deposit(Number(customAmount))) {
      setIsCustomOpen(false)
      setCustomAmount('')
    }
  }

  if (isCustomOpen) {
    return (
      <form className="jar__custom" onSubmit={handleCustomSubmit}>
        <label className="form__field">
          Kwota wpłaty (zł, najwyżej {toDeposit})
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max={toDeposit}
            step="1"
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value)}
            placeholder={`od 1 do ${toDeposit}`}
            required
            autoFocus
          />
        </label>
        <button type="submit" className="button jar__button" disabled={isBusy}>Dodaj</button>
        <button type="button" className="button button--ghost jar__button" onClick={() => setIsCustomOpen(false)}>
          Anuluj
        </button>
      </form>
    )
  }

  if (toDeposit === 0) return null

  return (
    <div className="jar__actions">
      <button
        type="button"
        className="button jar__button"
        onClick={() => deposit(toDeposit)}
        disabled={isBusy}
        aria-label={`Wrzuć całość: ${toDeposit} zł`}
      >
        Wrzuć całość
      </button>
      {children ?? (
        <button type="button" className="button button--outline jar__button" onClick={() => setIsCustomOpen(true)}>
          Inna kwota
        </button>
      )}
    </div>
  )
}
