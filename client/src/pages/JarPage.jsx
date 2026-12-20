import { useState } from 'react'
import { Link } from 'react-router-dom'
import EmptyState from '../components/EmptyState.jsx'
import ConfirmSheet from '../components/ConfirmSheet.jsx'
import Icon from '../components/Icon.jsx'
import JarDeposit from '../components/JarDeposit.jsx'
import MoneyJar, { Stars } from '../components/MoneyJar.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useJar } from '../hooks/useJar.js'
import { formatDate, localDateString } from '../utils/dates.js'
import { pluralize } from '../utils/habits.js'
import { JAR_SKINS, STAGES, jarLevel } from '../utils/jarLevels.js'

// '2026-12-14T18:00:00Z' -> "14 grudnia" (the day on the user's device)
function depositDate(createdAt) {
  return formatDate(localDateString(new Date(createdAt)), { day: 'numeric', month: 'long' })
}

// Dates grouped by month, newest first: [['grudzień 2026', '3, 4, 11'], ...]
function daysByMonth(dates) {
  const months = new Map()
  for (const date of dates) {
    const month = formatDate(date, { month: 'long', year: 'numeric' })
    months.set(month, [...(months.get(month) ?? []), Number(date.slice(8))])
  }
  return [...months].reverse().map(([month, days]) => [month, days.join(', ')])
}

// "Skarbonka" page (/jar, opened from the card on Today): the box with its level and the progress to
// the next one, what is left to put in, all 5 boxes (the next ones hidden), the penalties of each habit and the last deposits.
// With the balance hidden (Profile setting) nothing here allows calculating it: a frosted jar, no level,
// no box list, no amounts of penalties or deposits (only the number of failed days).
export default function JarPage() {
  const { user } = useAuth()
  const peek = !user.jar_hidden
  const [today] = useState(localDateString)
  const [toDelete, setToDelete] = useState(null) // the deposit to delete, waiting for confirmation
  const { jar, dropKey, levelUp, isBusy, error, deposit, deleteDeposit } = useJar(today, peek)

  const header = (
    <PageHeader
      title="Skarbonka"
      subtitle={
        <Link to="/" className="back-link">
          <Icon name="chevronLeft" size={16} />
          Dzisiaj
        </Link>
      }
    />
  )

  if (!jar) {
    return (
      <section>
        {header}
        {error && <p className="form__error" role="alert">{error}</p>}
      </section>
    )
  }
  if (!jar.enabled) {
    return (
      <section>
        {header}
        {/* explains the jar to a user who has not used it yet (e.g. a new user) */}
        <EmptyState
          art={
            <span className="empty-state__jar">
              <MoneyJar amount={0} visible showNext={false} />
            </span>
          }
          text="Ustaw w nawyku karę, np. 5 zł. Za każdy nieudany (czerwony) dzień tyle wrzucasz do skarbonki. Karę ustawisz przy dodawaniu nawyku."
          action={
            <Link to="/habits/new" className="button">
              <Icon name="plus" size={20} />
              Dodaj nawyk z karą
            </Link>
          }
        />
      </section>
    )
  }

  const { toDeposit, deposited } = jar
  const level = jarLevel(deposited)
  // progress from the start of the current stage to the next level (0-100%)
  const stageStart = level.skin.thresholds[level.stage - 1]
  const toNext = level.isMax ? 100 : ((deposited - stageStart) / (level.nextAt - stageStart)) * 100

  function handleDelete() {
    deleteDeposit(toDelete)
    setToDelete(null)
  }

  return (
    <section className="jar-page">
      {header}

      {/* the box and its level */}
      <div className="card section jar-hero">
        <MoneyJar amount={deposited} visible={peek} dropKey={dropKey} celebrate={levelUp} showNext={false} />
        {peek ? (
          <>
            <h2 className="jar-hero__name">{level.skin.name}</h2>
            <span className="jar-hero__stars">
              <Stars stage={level.stage} />
            </span>
            <p className="jar-hero__note">
              Poziom {level.level} z {JAR_SKINS.length * STAGES}. W skarbonce {deposited} zł
            </p>
            <span
              className="progress jar-hero__progress"
              role="progressbar"
              aria-label="Postęp do następnego poziomu"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(toNext)}
            >
              <span className="progress__bar" style={{ width: `${toNext}%` }} />
            </span>
            <p className="jar-hero__note">
              {level.isMax ? 'Najwyższy poziom skarbonki' : `Następny poziom za ${level.nextAt - deposited} zł`}
            </p>
          </>
        ) : (
          <p className="jar-hero__note">
            Zawartość jest ukryta. Możesz ją pokazać w <Link to="/profile">Profilu</Link>.
          </p>
        )}
        {levelUp && (
          <p className={`jar__level-up${levelUp.big ? ' jar__level-up--big' : ''}`} role="status">
            {levelUp.text}
          </p>
        )}
      </div>

      {/* what is left to put into the real jar */}
      <div className="card section jar-due">
        <p className="jar__note">Do wrzucenia</p>
        <p className="jar-due__amount">{toDeposit} zł</p>
        {toDeposit === 0 && <p className="jar__note">Wszystko wrzucone. Tak trzymaj!</p>}
        <JarDeposit toDeposit={toDeposit} isBusy={isBusy} deposit={deposit} />
        {error && <p className="form__error" role="alert">{error}</p>}
      </div>

      {/* all 5 boxes: reached, current, next ones as a surprise (hidden mode: not shown, the box tells the amount) */}
      {peek && (
        <div className="card section">
          <h2 className="jar-page__title">Kolejne skarbonki</h2>
          <ol className="jar-skins">
            {JAR_SKINS.map((skin, index) => {
              const state = index < level.skinIndex ? 'done' : index === level.skinIndex ? 'now' : 'next'
              return (
                <li key={skin.id} className={`jar-skins__item jar-skins__item--${state}`}>
                  {state === 'next' ? (
                    // a box not reached yet stays a surprise: only a question mark and the amount it starts at
                    <>
                      <span className="jar-skins__art jar-skins__art--mystery" aria-hidden="true">?</span>
                      <span className="jar-skins__name">
                        <span aria-hidden="true">???</span>
                        <span className="visually-hidden">Niespodzianka</span>
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="jar-skins__art">
                        {/* the box at the start of its range, drawn small */}
                        <MoneyJar amount={skin.thresholds[0]} visible showNext={false} />
                      </span>
                      <span className="jar-skins__name">{skin.name}</span>
                    </>
                  )}
                  <span className="jar-skins__note">
                    {state === 'done' ? 'zdobyta' : state === 'now' ? 'teraz' : `od ${skin.thresholds[0]} zł`}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      )}

      <div className="card section">
        <h2 className="jar-page__title">Kary za nawyki</h2>
        <ul className="jar__list">
          {jar.habits.map((habit) => (
            <li key={habit.id}>
              <span className="jar__item-text">
                <strong>
                  {habit.name}
                  {habit.archived && <span className="jar__muted"> (archiwum)</span>}
                </strong>
                <span className="jar__muted">
                  {habit.missed} {pluralize(habit.missed, 'nieudany dzień', 'nieudane dni', 'nieudanych dni')}
                  {peek && ` × ${habit.penaltyAmount} zł`}
                </span>
                {/* which days it is for, so the user can check every penalty in the History */}
                {habit.missed > 0 && (
                  <details className="jar__days">
                    <summary aria-label={`Pokaż dni: ${habit.name}`}>Pokaż dni</summary>
                    {daysByMonth(habit.days).map(([month, days]) => (
                      <p key={month}>
                        <strong>{month}:</strong> {days}
                      </p>
                    ))}
                  </details>
                )}
              </span>
              {peek && <strong>{habit.total} zł</strong>}
            </li>
          ))}
        </ul>
      </div>

      {jar.deposits.length > 0 && (
        <div className="card section">
          <h2 className="jar-page__title">Ostatnie wpłaty</h2>
          <ul className="jar__list">
            {jar.deposits.map((item) => (
              <li key={item.id}>
                <span>{depositDate(item.createdAt)}</span>
                <span className="jar__deposit">
                  {/* the amount stays hidden together with the jar */}
                  <strong>{peek ? `${item.amount} zł` : <span className="jar__muted">kwota ukryta</span>}</strong>
                  <button
                    type="button"
                    className="jar__undo"
                    onClick={() => setToDelete(item)}
                    disabled={isBusy}
                    aria-label={`Usuń wpłatę z ${depositDate(item.createdAt)}`}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {toDelete && (
        <ConfirmSheet
          title={`Usunąć wpłatę z ${depositDate(toDelete.createdAt)}?`}
          text="Ta kwota wróci do sumy „Do wrzucenia”."
          confirmLabel="Usuń wpłatę"
          isDanger
          onConfirm={handleDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </section>
  )
}
