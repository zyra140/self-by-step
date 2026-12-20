import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useJar } from '../hooks/useJar.js'
import { jarLevel } from '../utils/jarLevels.js'
import Icon from './Icon.jsx'
import JarDeposit from './JarDeposit.jsx'
import MoneyJar, { Stars } from './MoneyJar.jsx'
import { PenaltyButton } from './PenaltySheet.jsx'

// Small "Skarbonka" card on the Today screen (step 10b): a small box with its stars, what is left to
// put in and the deposit buttons. The whole top row links to the /jar page with the details
// (level, penalties, deposits). Hidden when no habit has a penalty.
//
// Whether the balance is visible is an account setting (users.jar_hidden), changed only on the
// Profile page: there is no button here, so the balance cannot be revealed by an accidental tap.
// When hidden, the box is frosted and there are no stars (the level would tell the amount).
export default function JarCard({ today, refreshKey }) {
  const { user } = useAuth()
  const peek = !user.jar_hidden
  const { jar, dropKey, levelUp, isBusy, error, deposit } = useJar(today, peek, refreshKey)

  if (!jar?.enabled) return error ? <p className="form__error" role="alert">{error}</p> : null

  const { toDeposit, deposited } = jar
  const level = jarLevel(deposited)

  return (
    <div className="card section jar">
      <Link to="/jar" className="jar__summary">
        <span className="jar__thumb">
          <MoneyJar amount={deposited} visible={peek} dropKey={dropKey} celebrate={levelUp} showNext={false} />
        </span>
        <span className="jar__summary-text">
          <span className="jar__title-row">
            <h2 className="jar__title">Skarbonka</h2>
            {peek ? (
              <Stars stage={level.stage} />
            ) : (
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

      <PenaltyButton jar={jar} today={today} peek={peek} />
      <JarDeposit toDeposit={toDeposit} isBusy={isBusy} deposit={deposit} />

      {levelUp && (
        <p className={`jar__level-up${levelUp.big ? ' jar__level-up--big' : ''}`} role="status">
          {levelUp.text}
        </p>
      )}
      {error && <p className="form__error" role="alert">{error}</p>}
    </div>
  )
}
