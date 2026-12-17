import { useState } from 'react'

// "Wrzuć X zł" and "Inna kwota" buttons of the money jar, with the form for another amount.
// Used by the small card on Today and by the /jar page. deposit(amount) comes from useJar
// and resolves to true when the deposit was saved.
export default function JarDeposit({ toDeposit, isBusy, deposit }) {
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
          Kwota wpłaty (zł)
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max="100000"
            step="1"
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value)}
            placeholder="np. 20"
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

  return (
    <div className="jar__actions">
      {toDeposit > 0 && (
        <button
          type="button"
          className="button jar__button"
          onClick={() => deposit(toDeposit)}
          disabled={isBusy}
          aria-label={`Wrzuć ${toDeposit} zł do skarbonki`}
        >
          Wrzuć {toDeposit} zł
        </button>
      )}
      <button type="button" className="button button--outline jar__button" onClick={() => setIsCustomOpen(true)}>
        Inna kwota
      </button>
    </div>
  )
}
