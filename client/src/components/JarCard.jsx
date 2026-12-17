import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
import { formatDate, localDateString } from '../utils/dates.js'
import { pluralize } from '../utils/habits.js'
import { jarLevel } from '../utils/jarLevels.js'
import Icon from './Icon.jsx'
import MoneyJar, { Stars } from './MoneyJar.jsx'

// "Skarbonka" card on the Today screen (step 10b).
// Penalties are calculated by the server from the logs (GET /api/jar); the user confirms
// putting money into the real jar with "Wrzuć X zł" (POST /api/jar/deposits).
// Hidden when no habit has a penalty.

// Whether the balance is visible is an account setting (users.jar_hidden), changed only on the
// Profile page: there is no button here, so the balance cannot be revealed by an accidental tap.
// When hidden, nothing on the card allows calculating the balance: the jar is frosted, deposit
// amounts and the penalty sums in "Szczegóły" are not shown (only the number of missed days).

// '2026-12-14T18:00:00Z' -> "14 grudnia" (the day on the user's device)
function depositDate(createdAt) {
  return formatDate(localDateString(new Date(createdAt)), { day: 'numeric', month: 'long' })
}

export default function JarCard({ today }) {
  const { user } = useAuth()
  const peek = !user.jar_hidden
  const [jar, setJar] = useState(null)
  const [isCustomOpen, setIsCustomOpen] = useState(false)
  const [customAmount, setCustomAmount] = useState('')
  const [dropKey, setDropKey] = useState(0)
  const [levelUp, setLevelUp] = useState(null) // message after a deposit reached a new level
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState('')

  // Returns the new data too, so a deposit can compare the levels before and after.
  const loadJar = useCallback(
    () =>
      apiFetch(`/jar?date=${today}`).then((data) => {
        setJar(data)
        return data
      }),
    [today],
  )

  useEffect(() => {
    loadJar().catch((err) => setError(err.message))
  }, [loadJar])

  // The level-up message disappears after a few seconds.
  useEffect(() => {
    if (!levelUp) return
    const timer = setTimeout(() => setLevelUp(null), 6000)
    return () => clearTimeout(timer) // cleanup: a new message restarts the timer
  }, [levelUp])

  // Runs a change (deposit / undo), then reloads the jar. `afterSave(newJar)` runs only on success.
  async function change(request, afterSave) {
    setError('')
    setIsBusy(true)
    try {
      await request()
      const newJar = await loadJar()
      afterSave?.(newJar)
    } catch (err) {
      setError(err.message)
    } finally {
      setIsBusy(false)
    }
  }

  function deposit(amount) {
    const before = jarLevel(jar.deposited)
    change(
      () => apiFetch('/jar/deposits', { method: 'POST', body: { amount } }),
      (newJar) => {
        setDropKey((key) => key + 1) // a coin falls into the box
        setIsCustomOpen(false)
        setCustomAmount('')
        // A new level is announced only when the balance is visible (otherwise it would reveal it).
        // The wording is neutral on purpose: the money comes from penalties, so failures are not praised.
        const after = jarLevel(newJar.deposited)
        if (peek && after.level > before.level) {
          // id: every level-up is a new event, so MoneyJar plays the animation again
          // (also when the previous message is still shown); fromAmount: the box before the deposit.
          const event = { id: Date.now(), fromAmount: jar.deposited }
          setLevelUp(
            after.skinIndex > before.skinIndex
              ? { ...event, big: true, text: `Skarbonka urosła! Teraz: ${after.skin.name}.` }
              : { ...event, big: false, text: `Nowy poziom: ${after.skin.name} ${'★'.repeat(after.stage)}` },
          )
        }
      },
    )
  }

  function handleCustomSubmit(event) {
    event.preventDefault()
    deposit(Number(customAmount))
  }

  function undoDeposit(item) {
    if (window.confirm(`Usunąć wpłatę z ${depositDate(item.createdAt)}?`)) {
      setLevelUp(null) // the level reached by this deposit no longer holds
      change(() => apiFetch(`/jar/deposits/${item.id}`, { method: 'DELETE' }))
    }
  }

  if (!jar?.enabled) return error ? <p className="form__error" role="alert">{error}</p> : null

  const { toDeposit, mayCost, deposited } = jar
  const level = jarLevel(deposited)

  return (
    <div className="card section jar">
      {/* summary row: small box, its stars and what is left to put in */}
      <div className="jar__summary">
        <span className="jar__thumb">
          <MoneyJar amount={deposited} visible={peek} dropKey={dropKey} celebrate={levelUp} showNext={false} />
        </span>
        <span className="jar__summary-text">
          <span className="jar__title-row">
            <h2 className="jar__title">Skarbonka</h2>
            {peek && <Stars stage={level.stage} />}
            {!peek && (
              <Link to="/profile" className="jar__hidden-note">
                <Icon name="eyeOff" size={16} />
                Zawartość ukryta
              </Link>
            )}
          </span>
          <span className="jar__note">
            {toDeposit > 0 ? (
              <>
                Do wrzucenia <strong className="jar__amount">{toDeposit} zł</strong>
              </>
            ) : (
              'Wszystko wrzucone. Tak trzymaj!'
            )}
          </span>
        </span>
      </div>

      {!isCustomOpen && (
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
      )}

      {levelUp && (
        <p className={`jar__level-up${levelUp.big ? ' jar__level-up--big' : ''}`} role="status">
          {levelUp.text}
        </p>
      )}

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
        {/* moved here from the top of the card to keep it short (step 10 polish) */}
        {(mayCost > 0 || peek) && (
          <p className="jar__note jar__details-note">
            {mayCost > 0 && `Oczekujące: + ${mayCost} zł, jeśli nie uzupełnisz ostatnich dni. `}
            {peek && (level.isMax ? 'Najwyższy poziom skarbonki.' : `Następny poziom za ${level.nextAt - deposited} zł.`)}
          </p>
        )}
        <ul className="jar__list">
          {jar.habits.map((habit) => (
            <li key={habit.id}>
              <span>
                {habit.name}
                {habit.archived && <span className="jar__muted"> (archiwum)</span>}
                <span className="jar__muted">
                  {' · '}
                  {habit.missed} {pluralize(habit.missed, 'nieudany dzień', 'nieudane dni', 'nieudanych dni')}
                  {peek && ` × ${habit.penaltyAmount} zł`}
                </span>
              </span>
              {peek && <strong>{habit.total} zł</strong>}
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
