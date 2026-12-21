import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useJar } from '../hooks/useJar.js'
import Icon from './Icon.jsx'
import JarDeposit from './JarDeposit.jsx'
import MoneyJar from './MoneyJar.jsx'
import { PenaltyButton } from './PenaltySheet.jsx'

// Small "Skarbonka" card on the Today screen (step 10b): a small box, what is left to
// put in and the deposit buttons. The whole top row links to the /jar page with the details
// (level, penalties, deposits). When no habit has a penalty: a one-row hint instead (JarHint),
// so the user learns the jar exists, until they close it ("×", users.jar_hint_hidden).
//
// Whether the balance is visible is an account setting (users.jar_hidden), changed only on the
// Profile page: there is no button here, so the balance cannot be revealed by an accidental tap.
// When hidden, the box is frosted.
// One row about the money jar for a user without penalties: links to /jar, which explains it and offers
// "Dodaj nawyk z karą". The "×" hides it for good (the jar stays in Profile).
function JarHint() {
  const { hideJarHint } = useAuth()
  const [error, setError] = useState('')

  return (
    <div className="section">
      <div className="jar-hint">
        <Link to="/jar" className="jar-hint__link">
          <span className="jar-hint__thumb" aria-hidden="true">
            🐷
          </span>
          <span className="jar-hint__text">
            <strong>Skarbonka</strong> Wrzucaj pieniądze za nieudane dni
          </span>
          <Icon name="chevronRight" size={18} />
        </Link>
        <button
          type="button"
          className="button button--ghost button--icon jar-hint__close"
          onClick={() => hideJarHint().catch((err) => setError(err.message))}
          aria-label="Ukryj podpowiedź o skarbonce"
        >
          <Icon name="close" size={18} />
        </button>
      </div>
      {error && <p className="form__error" role="alert">{error}</p>}
    </div>
  )
}

export default function JarCard({ today, refreshKey }) {
  const { user } = useAuth()
  const peek = !user.jar_hidden
  const { jar, dropKey, levelUp, isBusy, error, deposit } = useJar(today, peek, refreshKey)

  if (error && !jar?.enabled) return <p className="form__error" role="alert">{error}</p>
  if (!jar) return null // still loading
  if (!jar.enabled) return user.jar_hint_hidden ? null : <JarHint />

  const { toDeposit, deposited } = jar

  return (
    <div className="card section jar">
      <Link to="/jar" className="jar__summary">
        <span className="jar__thumb">
          <MoneyJar amount={deposited} visible={peek} dropKey={dropKey} celebrate={levelUp} showNext={false} />
        </span>
        <span className="jar__summary-text">
          <span className="jar__title-row">
            <h2 className="jar__title">Skarbonka</h2>
            {!peek && (
              <span className="jar__hidden-note">
                <Icon name="eyeOff" size={16} />
                ukryta
              </span>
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
        <Icon name="chevronRight" size={18} />
      </Link>

      {/* another amount can be paid on the /jar page, here only the two most important actions */}
      {toDeposit > 0 && (
        <JarDeposit toDeposit={toDeposit} isBusy={isBusy} deposit={deposit}>
          <PenaltyButton jar={jar} today={today} peek={peek} />
        </JarDeposit>
      )}

      {levelUp && (
        <p className={`jar__level-up${levelUp.big ? ' jar__level-up--big' : ''}`} role="status">
          {levelUp.text}
        </p>
      )}
      {error && <p className="form__error" role="alert">{error}</p>}
    </div>
  )
}
