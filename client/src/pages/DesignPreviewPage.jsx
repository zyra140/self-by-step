import EmptyState, { FirstHabitState } from '../components/EmptyState.jsx'
import HabitTile from '../components/HabitTile.jsx'
import Icon from '../components/Icon.jsx'
import Logo from '../components/Logo.jsx'
import MoneyJar from '../components/MoneyJar.jsx'
import { TabBar, TopBar } from '../components/Navigation.jsx'
import PageHeader from '../components/PageHeader.jsx'
import DayStairs from '../components/DayStairs.jsx'
import { dayState } from '../utils/habits.js'
import { JAR_SKINS } from '../utils/jarLevels.js'
import './DesignPreviewPage.css'

// Design preview (available only in development mode, see App.jsx).
// Shows the visual decisions and mockups of the main screens built from the same
// components and CSS classes as the real app, with made-up sample data.

// Redesign "Schodki" (2026-12-17): navy for text and actions, green only for success.
const COLORS = [
  { token: '--color-bg', hex: '#f1f4f8', use: 'Tło strony' },
  { token: '--color-surface', hex: '#ffffff', use: 'Karty, listy, pola' },
  { token: '--color-text', hex: '#16213a', use: 'Tekst' },
  { token: '--color-text-secondary', hex: '#566176', use: 'Tekst pomocniczy' },
  { token: '--color-primary', hex: '#16213a', use: 'Akcja: przyciski, linki' },
  { token: '--color-primary-soft', hex: '#e3e9f5', use: 'Tło akcji drugorzędnej' },
  { token: '--color-success', hex: '#12805c', use: 'Tylko sukces: wykonane' },
  { token: '--color-avoid', hex: '#9a4a00', use: 'Nawyki „unikaj”' },
  { token: '--color-danger', hex: '#d70015', use: 'Błędy, niewykonane' },
  { token: '--color-focus', hex: '#2b50d6', use: 'Obwódka fokusu' },
]

// Same shape as the habits returned by GET /api/habits/today.
const days = (count) => ({ count, unit: 'day' })
const SAMPLE_HABITS = [
  {
    id: 1, name: 'Siłownia', icon: '🏋️', color: 'red', kind: 'do', success: true, log: {}, streak: { count: 3, unit: 'week' },
    weekProgress: { done: 3, required: 4, isFirstWeek: false },
  },
  { id: 2, name: 'Woda', icon: '💧', color: 'blue', kind: 'do', unit: 'ml', targetValue: 2000, success: false, log: { value: 1500 }, streak: days(9) },
  { id: 3, name: 'Bez słodyczy', icon: '🍬', color: 'pink', kind: 'avoid', success: true, log: {}, streak: days(12) },
  { id: 4, name: 'Sen', icon: '😴', color: 'purple', kind: 'do', unit: 'h', targetValue: 8, success: false, log: null, streak: days(0) },
  { id: 5, name: 'Czytanie 20 minut', icon: '📖', color: 'yellow', kind: 'do', success: false, log: null, streak: days(1) },
]

const SAMPLE_MEALS = [
  { id: 1, type: 'Śniadanie', name: 'Owsianka z owocami' },
  { id: 2, type: 'Obiad', name: 'Kurczak z ryżem i warzywami' },
]

const WEEK = [
  { weekday: 'pn', day: 7, dot: 'full' },
  { weekday: 'wt', day: 8, dot: 'partial' },
  { weekday: 'śr', day: 9, dot: 'full' },
  { weekday: 'cz', day: 10, dot: 'partial', selected: true },
  { weekday: 'pt', day: 11, dot: 'full' },
  { weekday: 'sb', day: 12, dot: 'partial' },
  { weekday: 'nd', day: 13, dot: 'none' },
]

const CHART = [
  { label: 'pn', percent: 100 },
  { label: 'wt', percent: 60 },
  { label: 'śr', percent: 80 },
  { label: 'cz', percent: 40 },
  { label: 'pt', percent: 100 },
  { label: 'sb', percent: 60 },
  { label: 'nd', percent: 20 },
]

const HABIT_RATES = [
  { name: 'Bez słodyczy', percent: 93 },
  { name: 'Siłownia', percent: 71 },
  { name: 'Woda', percent: 64 },
  { name: 'Czytanie 20 minut', percent: 43 },
]

// stairStates({ done: 2, none: 1 }) -> ['done', 'done', 'none']: day states for the DayStairs examples
const stairStates = (counts) => Object.entries(counts).flatMap(([state, n]) => Array(n).fill(state))

// ----- Building blocks of the preview -----

function PhoneFrame({ label, active, children }) {
  return (
    <figure className="mock">
      <div className="mock-phone">
        <div className="mock-phone__status">
          <span>9:41</span>
          <span className="mock-phone__notch" />
          <span>100%</span>
        </div>
        <div className={`mock-phone__screen${active ? ' mock-phone__screen--tabbar' : ''}`}>{children}</div>
        {active && <TabBar mockActive={active} />}
      </div>
      <figcaption>{label}</figcaption>
    </figure>
  )
}

function AddButton() {
  return (
    <span className="button button--icon" aria-label="Dodaj nawyk">
      <Icon name="plus" />
    </span>
  )
}

function HabitList({ habits }) {
  return (
    <ul className="list">
      {habits.map((habit) => (
        <li key={habit.id}>
          <HabitTile habit={habit} />
        </li>
      ))}
    </ul>
  )
}

function MealList() {
  return (
    <ul className="list">
      {SAMPLE_MEALS.map((meal) => (
        <li key={meal.id} className="list-row">
          <span className="list-row__label">{meal.name}</span>
          <span className="list-row__value">{meal.type}</span>
        </li>
      ))}
      <li className="list-row">
        <span className="mock-link"><Icon name="plus" size={18} /> Dodaj posiłek</span>
      </li>
    </ul>
  )
}

// ----- Screens -----

function TodayScreen() {
  return (
    <>
      <PageHeader subtitle="sobota, 12 grudnia" title="Dzisiaj" action={<AddButton />} />
      <DayStairs states={SAMPLE_HABITS.map(dayState)} />
      <div className="section">
        <h2 className="section__title">Nawyki</h2>
        <HabitList habits={SAMPLE_HABITS} />
      </div>
      <div className="section">
        <h2 className="section__title">Posiłki</h2>
        <MealList />
      </div>
    </>
  )
}

function HabitFormScreen() {
  return (
    <>
      <PageHeader title="Nowy nawyk" />
      <form className="form" onSubmit={(e) => e.preventDefault()}>
        <label className="form__field">
          Nazwa
          <input type="text" defaultValue="Woda" />
        </label>
        <div className="form__field">
          Rodzaj
          <div className="segmented">
            <label className="segmented__option">
              <input type="radio" name="mock-kind" defaultChecked />
              <span>Wykonuj</span>
            </label>
            <label className="segmented__option">
              <input type="radio" name="mock-kind" />
              <span>Unikaj</span>
            </label>
          </div>
        </div>
        <ul className="list">
          <li>
            <label className="list-row">
              <span className="list-row__label">Cel liczbowy</span>
              <input type="checkbox" className="switch" defaultChecked />
            </label>
          </li>
        </ul>
        <div className="form__row">
          <label className="form__field">
            Jednostka
            <input type="text" defaultValue="ml" />
          </label>
          <label className="form__field">
            Cel dzienny
            <input type="number" defaultValue="2000" />
          </label>
        </div>
        <button type="submit" className="button button--block">Zapisz nawyk</button>
        <button type="button" className="button button--ghost button--block">Anuluj</button>
      </form>
    </>
  )
}

function HistoryScreen() {
  return (
    <>
      <PageHeader title="Historia" />
      <div className="card section">
        <div className="mock-month">
          <span className="button button--ghost button--icon"><Icon name="chevronLeft" /></span>
          <strong>grudzień 2026</strong>
          <span className="button button--ghost button--icon"><Icon name="chevronRight" /></span>
        </div>
        <div className="week-strip">
          {WEEK.map((d) => (
            <button
              key={d.day}
              type="button"
              className={`week-strip__day${d.selected ? ' week-strip__day--selected' : ''}`}
            >
              <span className="week-strip__weekday">{d.weekday}</span>
              <span className="week-strip__number">{d.day}</span>
              <span className={`week-strip__dot week-strip__dot--${d.dot}`} />
            </button>
          ))}
        </div>
      </div>
      <div className="section">
        <h2 className="section__title">Czwartek, 10 grudnia</h2>
        <HabitList
          habits={[
            { ...SAMPLE_HABITS[0], success: false, log: null, streak: days(0) },
            { ...SAMPLE_HABITS[1], success: true, log: { value: 2250 }, streak: days(0) },
            { ...SAMPLE_HABITS[2], streak: days(0) },
          ]}
        />
      </div>
      <div className="section">
        <h2 className="section__title">Posiłki</h2>
        <MealList />
      </div>
    </>
  )
}

function StatsScreen() {
  return (
    <>
      <PageHeader title="Statystyki" />
      <div className="segmented section">
        <label className="segmented__option">
          <input type="radio" name="mock-range" defaultChecked />
          <span>7 dni</span>
        </label>
        <label className="segmented__option">
          <input type="radio" name="mock-range" />
          <span>30 dni</span>
        </label>
      </div>
      <div className="stat-grid section">
        <div className="card stat">
          <span className="stat__label">Najdłuższa obecna seria</span>
          <span className="stat__value">12 <span className="stat__unit">dni</span></span>
        </div>
        <div className="card stat">
          <span className="stat__label">Skuteczność</span>
          <span className="stat__value">78<span className="stat__unit">%</span></span>
        </div>
      </div>
      <div className="card section">
        <h2 className="mock-card-title">Wykonane nawyki</h2>
        {/* Placeholder: the chart technique (library vs own SVG) is decided in step 8. */}
        <div className="mock-chart">
          {CHART.map((bar) => (
            <div key={bar.label} className="mock-chart__col">
              <span className="mock-chart__bar" style={{ height: `${bar.percent}%` }} />
              <span className="mock-chart__label">{bar.label}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="section">
        <h2 className="section__title">Skuteczność nawyków</h2>
        <ul className="list">
          {HABIT_RATES.map((rate) => (
            <li key={rate.name} className="list-row mock-rate">
              <span className="list-row__label">{rate.name}</span>
              <span className="list-row__value">{rate.percent}%</span>
              <span className="progress mock-rate__bar">
                <span className="progress__bar" style={{ width: `${rate.percent}%` }} />
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

function LoginScreen() {
  return (
    <div className="auth mock-auth">
      <header className="auth__header">
        <Logo size={64} />
        <h1 className="auth__title">Witaj ponownie</h1>
        <p className="auth__subtitle">Zaloguj się, aby kontynuować swoje kroki.</p>
      </header>
      <form className="form" onSubmit={(e) => e.preventDefault()}>
        <label className="form__field">
          E-mail
          <input type="email" defaultValue="anna@example.com" />
        </label>
        <label className="form__field">
          Hasło
          <input type="password" defaultValue="haslo1234" />
        </label>
        <p className="form__error">Nieprawidłowy e-mail lub hasło</p>
        <button type="submit" className="button button--block">Zaloguj się</button>
      </form>
      <p className="auth__footer">
        Nie masz konta? <span className="mock-link">Zarejestruj się</span>
      </p>
    </div>
  )
}

// ----- Page -----

export default function DesignPreviewPage() {
  return (
    <div className="design">
      <header className="design__intro">
        <Logo size={48} />
        <div>
          <h1 className="page-header__title">Projekt interfejsu</h1>
          <p className="auth__subtitle">
            Self by Step: decyzje wizualne i makiety głównych ekranów (dane przykładowe).
          </p>
        </div>
      </header>

      <section className="design__section">
        <h2 className="design__heading">1. Kolory</h2>
        <div className="design__swatches">
          {COLORS.map((color) => (
            <div key={color.token} className="card design__swatch">
              <span className="design__swatch-color" style={{ background: `var(${color.token})` }} />
              <strong>{color.use}</strong>
              <code>{color.token}</code>
              <code>{color.hex}</code>
            </div>
          ))}
        </div>
      </section>

      <section className="design__section">
        <h2 className="design__heading">2. Typografia</h2>
        <div className="card design__type">
          <p style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--font-size-xl)', fontWeight: 800 }}>
            Tytuł strony 40 px (Bricolage Grotesque)
          </p>
          <p style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--font-size-lg)', fontWeight: 700 }}>
            Nagłówek sekcji 22 px
          </p>
          <p style={{ fontSize: 'var(--font-size-md)' }}>
            Tekst podstawowy 17 px (Atkinson Hyperlegible): Każdy dzień to nowy krok.
          </p>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
            Tekst pomocniczy 15 px
          </p>
          <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>Podpis 13 px</p>
        </div>
      </section>

      <section className="design__section">
        <h2 className="design__heading">3. Komponenty</h2>
        <div className="design__components">
          <div className="card design__row">
            <button type="button" className="button">Główny</button>
            <button type="button" className="button button--secondary">Drugorzędny</button>
            <button type="button" className="button button--danger">Usuń</button>
            <button type="button" className="button button--outline">Inna kwota</button>
            <button type="button" className="button button--ghost">Anuluj</button>
            <button type="button" className="button button--icon" aria-label="Dodaj"><Icon name="plus" /></button>
          </div>
          <div className="card design__row">
            <input className="input design__input" placeholder="Pole tekstowe" />
            <input type="checkbox" className="switch" defaultChecked aria-label="Przełącznik" />
            <span className="badge badge--do">Wykonuj</span>
            <span className="badge badge--avoid">Unikaj</span>
            <span className="badge badge--success">Cel tygodnia osiągnięty</span>
          </div>
          <HabitList habits={SAMPLE_HABITS.slice(0, 3)} />
        </div>
      </section>

      <section className="design__section">
        <h2 className="design__heading">4. Ekrany: telefon</h2>
        <div className="design__phones">
          <PhoneFrame label="Logowanie">
            <LoginScreen />
          </PhoneFrame>
          <PhoneFrame label="Dzisiaj: nowy użytkownik" active="/">
            <PageHeader subtitle="sobota, 12 grudnia" title="Dzisiaj" action={<AddButton />} />
            <FirstHabitState />
          </PhoneFrame>
          <PhoneFrame label="Dzisiaj" active="/">
            <TodayScreen />
          </PhoneFrame>
          <PhoneFrame label="Nowy nawyk">
            <HabitFormScreen />
          </PhoneFrame>
          <PhoneFrame label="Historia" active="/history">
            <HistoryScreen />
          </PhoneFrame>
          <PhoneFrame label="Statystyki" active="/stats">
            <StatsScreen />
          </PhoneFrame>
          <PhoneFrame label="Statystyki: brak danych" active="/stats">
            <PageHeader title="Statystyki" />
            <EmptyState
              title="Jeszcze za wcześnie"
              text="Statystyki pojawią się, gdy oznaczysz swoje nawyki przez kilka dni."
            />
          </PhoneFrame>
        </div>
      </section>

      <section className="design__section">
        <h2 className="design__heading">5. Ekran: komputer</h2>
        <figure className="mock">
          <div className="mock-desktop">
            <div className="mock-desktop__bar">
              <span /><span /><span />
            </div>
            <div className="mock-desktop__screen">
              <TopBar mockActive="/" />
              <div className="mock-desktop__content">
                <TodayScreen />
              </div>
            </div>
          </div>
          <figcaption>Dzisiaj (szerokość od 768 px: górny pasek zamiast dolnego)</figcaption>
        </figure>
      </section>

      {/* Day progress stairs (DayStairs.jsx) in edge cases: none done, mixed states, all done (also with a skip), 1-2 habits (a new user), many habits, all skipped */}
      <section className="design__section">
        <h2 className="design__heading">6. Schodki postępu dnia</h2>
        <div className="design__stairs">
          <DayStairs states={stairStates({ none: 4 })} />
          <DayStairs states={stairStates({ done: 2, missed: 1, none: 3, skipped: 1 })} />
          <DayStairs states={stairStates({ done: 3 })} />
          <DayStairs states={stairStates({ done: 2, skipped: 1 })} />
          <DayStairs states={stairStates({ none: 1 })} />
          <DayStairs states={stairStates({ done: 1 })} />
          <DayStairs states={stairStates({ done: 1, none: 1 })} />
          <DayStairs states={stairStates({ done: 5, missed: 2, none: 5 })} />
          <DayStairs states={stairStates({ skipped: 2 })} />
        </div>
      </section>

      {/* step 10b: every money box skin at every stage (a row per skin), plus the hidden (frosted) state */}
      <section className="design__section">
        <h2 className="design__heading">7. Skarbonki (poziomy)</h2>
        {JAR_SKINS.map((skin) => (
          <div key={skin.id} className="design__jars">
            {skin.thresholds.map((threshold) => (
              <MoneyJar key={threshold} amount={threshold} visible />
            ))}
          </div>
        ))}
        <div className="design__jars">
          <MoneyJar amount={140} visible={false} />
        </div>
      </section>
    </div>
  )
}
