import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../api/client.js'
import { formatDate, localDateString } from '../utils/dates.js'
import { pluralize } from '../utils/habits.js'
import Icon from './Icon.jsx'
import MoneyJar from './MoneyJar.jsx'

// "Skarbonka" card on the Today screen (step 10b).
// Penalties are calculated by the server from the logs (GET /api/jar); the user confirms
// putting money into the real jar with "Potwierdź wpłatę" (POST /api/jar/deposits).
// Hidden when no habit has a penalty.

// Whether the user wants to see what is inside the jar. It is a display preference of this
// device, not habit data, so it is kept in localStorage instead of the database.
const PEEK_KEY = 'sbs_jar_peek'

function readPeek() {
  return localStorage.getItem(PEEK_KEY) !== 'false' // visible unless the user hid it
}

// '2026-12-14T18:00:00Z' -> "14 grudnia" (the day on the user's device)
function depositDate(createdAt) {
  return formatDate(localDateString(new Date(createdAt)), { day: 'numeric', month: 'long' })
}

export default function JarCard({ today }) {
  const [jar, setJar] = useState(null)
  const [peek, setPeek] = useState(readPeek)
  const [isCustomOpen, setIsCustomOpen] = useState(false)
  const [customAmount, setCustomAmount] = useState('')
  const [dropKey, setDropKey] = useState(0)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState('')

  const loadJar = useCallback(() => apiFetch(`/jar?date=${today}`).then(setJar), [today])

  useEffect(() => {
    loadJar().catch((err) => setError(err.message))
  }, [loadJar])

  function togglePeek() {
    localStorage.setItem(PEEK_KEY, String(!peek))
    setPeek(!peek)
  }

  // Runs a change (deposit / undo), then reloads the jar. `afterSave` runs only on success.
  async function change(request, afterSave) {
    setError('')
    setIsBusy(true)
    try {
      await request()
      afterSave?.()
      await loadJar()
    } catch (err) {
      setError(err.message)
    } finally {
      setIsBusy(false)
    }
  }

  function deposit(amount) {
    change(
      () => apiFetch('/jar/deposits', { method: 'POST', body: { amount } }),
      () => {
        setDropKey((key) => key + 1) // a coin falls into the jar
        setIsCustomOpen(false)
        setCustomAmount('')
      },
    )
  }

  function handleCustomSubmit(event) {
    event.preventDefault()
    deposit(Number(customAmount))
  }

  function undoDeposit(item) {
    if (window.confirm(`Usunąć wpłatę z ${depositDate(item.createdAt)}?`)) {
      change(() => apiFetch(`/jar/deposits/${item.id}`, { method: 'DELETE' }))
    }
  }

  if (!jar?.enabled) return error ? <p className="form__error" role="alert">{error}</p> : null

  const { toDeposit, mayCost, deposited } = jar

  return (
    <div className="card section jar">
      <div className="jar__header">
        <h2 className="jar__title">Skarbonka</h2>
        <button
          type="button"
          className="jar__peek"
          onClick={togglePeek}
          aria-pressed={peek}
          aria-label={peek ? 'Ukryj stan skarbonki' : 'Pokaż stan skarbonki'}
          title={peek ? 'Ukryj stan skarbonki' : 'Pokaż stan skarbonki'}
        >
          <Icon name={peek ? 'eye' : 'eyeOff'} size={20} />
        </button>
      </div>

      <div className="jar__body">
        <MoneyJar amount={deposited} visible={peek} dropKey={dropKey} />

        <div className="jar__info">
          <span className="jar__label">Do wrzucenia</span>
          <span className={`jar__amount${toDeposit > 0 ? ' jar__amount--due' : ''}`}>{toDeposit} zł</span>
          {mayCost > 0 && (
            <span className="jar__note">
              + {mayCost} zł, jeśli nie uzupełnisz ostatnich dni
            </span>
          )}
          {toDeposit > 0 ? (
            <button
              type="button"
              className="button jar__button"
              onClick={() => deposit(toDeposit)}
              disabled={isBusy}
              aria-label={`Potwierdź wpłatę ${toDeposit} zł do skarbonki`}
            >
              Potwierdź {toDeposit} zł
            </button>
          ) : (
            <span className="jar__note">Wszystko wrzucone. Tak trzymaj!</span>
          )}
          {!isCustomOpen && (
            <button
              type="button"
              className="button button--ghost jar__button"
              onClick={() => setIsCustomOpen(true)}
            >
              Inna kwota
            </button>
          )}
        </div>
      </div>

      {isCustomOpen && (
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
          <button type="submit" className="button" disabled={isBusy}>Dodaj</button>
          <button type="button" className="button button--ghost" onClick={() => setIsCustomOpen(false)}>
            Anuluj
          </button>
        </form>
      )}

      {error && <p className="form__error" role="alert">{error}</p>}

      <details className="jar__details">
        <summary>Szczegóły</summary>
        <ul className="jar__list">
          {jar.habits.map((habit) => (
            <li key={habit.id}>
              <span>
                {habit.name}
                {habit.archived && <span className="jar__muted"> (archiwum)</span>}
                <span className="jar__muted">
                  {' · '}
                  {habit.missed} {pluralize(habit.missed, 'nieudany dzień', 'nieudane dni', 'nieudanych dni')} ×{' '}
                  {habit.penaltyAmount} zł
                </span>
              </span>
              <strong>{habit.total} zł</strong>
            </li>
          ))}
        </ul>
        {jar.deposits.length > 0 && (
          <>
            <h3 className="jar__subtitle">Ostatnie wpłaty</h3>
            <ul className="jar__list">
              {jar.deposits.map((item) => (
                <li key={item.id}>
                  <span>{depositDate(item.createdAt)}</span>
                  <span className="jar__deposit">
                    {/* the amount stays hidden together with the jar */}
                    <strong>{peek ? `${item.amount} zł` : '••• zł'}</strong>
                    <button
                      type="button"
                      className="jar__undo"
                      onClick={() => undoDeposit(item)}
                      disabled={isBusy}
                      aria-label={`Usuń wpłatę z ${depositDate(item.createdAt)}`}
                      title="Usuń wpłatę"
                    >
                      <Icon name="close" size={16} />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </details>
    </div>
  )
}
