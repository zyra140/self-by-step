import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import ConfirmSheet from '../components/ConfirmSheet.jsx'
import LoadError from '../components/LoadError.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { HABIT_COLORS, HABIT_ICONS } from '../utils/habitLooks.js'
import { HABIT_TEMPLATES } from '../utils/habitTemplates.js'

const EMPTY_FORM = {
  name: '',
  kind: 'do',
  hasTarget: false,
  unit: '',
  targetValue: '',
  daysPerWeek: 7,
  hasPenalty: false, // money jar (step 10b)
  penaltyAmount: '',
  icon: null, // the look of the habit (optional): an emoji from HABIT_ICONS and a color key
  color: null,
}

// Habit from the API -> form state (inputs always hold strings).
function habitToForm(habit) {
  return {
    name: habit.name,
    kind: habit.kind,
    hasTarget: habit.targetValue != null,
    unit: habit.unit ?? '',
    targetValue: habit.targetValue != null ? String(habit.targetValue) : '',
    daysPerWeek: habit.daysPerWeek,
    hasPenalty: habit.penaltyAmount != null,
    penaltyAmount: habit.penaltyAmount != null ? String(habit.penaltyAmount) : '',
    icon: habit.icon,
    color: habit.color,
  }
}

// Form state -> request body. Without a numeric target, unit and target are not sent.
// The server validates everything again, so the form only converts the types.
function formToBody(form) {
  return {
    name: form.name,
    kind: form.kind,
    daysPerWeek: form.daysPerWeek,
    unit: form.hasTarget ? form.unit : null,
    targetValue: form.hasTarget ? Number(form.targetValue) : null,
    penaltyAmount: form.hasPenalty ? Number(form.penaltyAmount) : null,
    // the color is the background of the icon, so without an icon it is not saved
    icon: form.icon,
    color: form.icon ? form.color : null,
  }
}

// Whether the form changes the habit's rules (kind, frequency, target, penalty). The server has the same
// check: once a habit has logs, its rules are fixed, so a change starts a new habit instead.
function rulesChanged(savedHabit, body) {
  return (
    savedHabit.kind !== body.kind ||
    savedHabit.daysPerWeek !== body.daysPerWeek ||
    savedHabit.targetValue !== body.targetValue ||
    savedHabit.penaltyAmount !== body.penaltyAmount
  )
}

// Messages shown under a field that the browser found invalid (required, min, max, step).
// The browser's own bubbles are turned off, because their text depends on the browser's language.
// The server's message when another active habit already has this name (routes/habits.js, NAME_TAKEN).
const NAME_TAKEN = 'Masz już nawyk o tej nazwie'

const FIELD_ERRORS = {
  name: 'Podaj nazwę nawyku.',
  unit: 'Podaj jednostkę z literą, np. ml.',
  targetValue: 'Podaj liczbę od 0 do 1 000 000.',
  penaltyAmount: 'Podaj pełną kwotę od 1 do 10 000 zł.',
}

// Message under one field (empty when the field is fine). The id links it to the input (aria-describedby),
// so a screen reader reads it together with the field.
function FieldError({ name, errors }) {
  if (!errors[name]) return null
  return (
    <span id={`${name}-error`} className="form__field-error">
      {errors[name]}
    </span>
  )
}

// One page for both adding (/habits/new) and editing (/habits/:id/edit) a habit.
export default function HabitFormPage() {
  const { id } = useParams() // undefined when adding a new habit
  const isEditing = id !== undefined
  const navigate = useNavigate()

  const [form, setForm] = useState(EMPTY_FORM)
  const [savedHabit, setSavedHabit] = useState(null) // the habit as stored on the server (edit mode)
  const [isLoading, setIsLoading] = useState(isEditing)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({}) // { fieldName: message } for invalid fields
  const nameInput = useRef(null)
  const [question, setQuestion] = useState(null) // the open question: 'replace' | 'delete' | null
  const firstInvalid = useRef(null) // the first wrong field of one submit attempt
  const [attempt, setAttempt] = useState(0) // "Spróbuj ponownie" (LoadError) increases it, which loads again

  // In edit mode, load the habit once and fill the form with its values.
  useEffect(() => {
    if (!isEditing) return
    apiFetch(`/habits/${id}`)
      .then((data) => {
        setSavedHabit(data.habit)
        setForm(habitToForm(data.habit))
      })
      .catch((err) => setError(err.message))
      .finally(() => setIsLoading(false))
  }, [id, isEditing, attempt])

  // Updates one field of the form, e.g. updateField('name', 'Woda').
  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined })) // a change hides the field's message
  }

  // The browser checks the fields (required, min, max) before submitting and fires "invalid" on each
  // wrong one. preventDefault() hides its bubble; our message is shown under the field instead.
  function handleInvalid(event) {
    event.preventDefault()
    const field = event.target
    setFieldErrors((current) => ({ ...current, [field.name]: FIELD_ERRORS[field.name] }))
    // The events of one attempt come one after another; the first wrong field gets the focus,
    // so the user sees what to fix. setTimeout clears the ref after all of them.
    if (!firstInvalid.current) {
      firstInvalid.current = field
      field.focus()
      setTimeout(() => (firstInvalid.current = null))
    }
  }

  // Props of a checked input: its name and the link to its message.
  const fieldProps = (name) => ({
    name,
    'aria-invalid': Boolean(fieldErrors[name]),
    'aria-describedby': fieldErrors[name] ? `${name}-error` : undefined,
  })

  // Runs a request, then goes to `nextPage`; on error shows the message and stays on the form.
  async function submit(request, nextPage) {
    setError('')
    setIsSubmitting(true)
    try {
      await request()
      navigate(nextPage)
    } catch (err) {
      // 409 with a name (create / replace / rename): another active habit has it, shown under the name field
      if (err.status === 409 && err.message === NAME_TAKEN) {
        setFieldErrors((current) => ({ ...current, name: NAME_TAKEN }))
        nameInput.current?.focus()
      } else {
        setError(err.message)
      }
      setIsSubmitting(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    const body = formToBody(form)
    if (isEditing && savedHabit.hasLogs && rulesChanged(savedHabit, body)) {
      setQuestion('replace')
    } else if (isEditing) {
      submit(() => apiFetch(`/habits/${id}`, { method: 'PUT', body }), '/habits')
    } else {
      submit(() => apiFetch('/habits', { method: 'POST', body }), '/')
    }
  }

  // Archiving uses the saved values, so unsaved changes in the form are not stored by accident.
  function handleArchiveToggle() {
    const body = { ...formToBody(habitToForm(savedHabit)), archived: !savedHabit.archived }
    submit(() => apiFetch(`/habits/${id}`, { method: 'PUT', body }), '/habits')
  }

  // The answers to the questions shown at the end of the page (ConfirmSheet).
  function handleReplace() {
    setQuestion(null)
    submit(() => apiFetch(`/habits/${id}/replace`, { method: 'POST', body: formToBody(form) }), '/habits')
  }
  function handleDelete() {
    setQuestion(null)
    submit(() => apiFetch(`/habits/${id}`, { method: 'DELETE' }), '/habits')
  }

  const title = isEditing ? 'Edytuj nawyk' : 'Nowy nawyk'

  if (isLoading) {
    return <PageHeader title={title} />
  }

  // e.g. the habit does not exist or belongs to someone else
  if (isEditing && !savedHabit) {
    return (
      <section>
        <PageHeader title={title} />
        <LoadError
          message={error}
          onRetry={() => {
            setError('')
            setIsLoading(true)
            setAttempt((count) => count + 1)
          }}
        />
      </section>
    )
  }

  const isAvoid = form.kind === 'avoid'
  const isDaily = form.daysPerWeek === 7

  return (
    <section>
      <PageHeader title={title} />
      <form className="form" onSubmit={handleSubmit} onInvalidCapture={handleInvalid}>
        {/* Templates only when adding: a click fills in the form (the penalty stays off), the user can still
            change everything before saving. List: utils/habitTemplates.js */}
        {!isEditing && (
          <div className="form__field">
            Szybki start
            <div className="chip-list">
              {HABIT_TEMPLATES.map((template) => (
                <button
                  key={template.label}
                  type="button"
                  className="button button--secondary chip"
                  onClick={() => setForm({ ...EMPTY_FORM, ...template.form })}
                >
                  {template.form.icon} {template.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="form__field">
          Nazwa
          <input
            type="text"
            value={form.name}
            ref={nameInput}
            onChange={(e) => updateField('name', e.target.value)}
            maxLength={40} // the same limit as on the server (routes/habits.js)
            placeholder={isAvoid ? 'np. Słodycze' : 'np. Siłownia'}
            required
            {...fieldProps('name')}
          />
          <FieldError name="name" errors={fieldErrors} />
        </label>

        {/* Icon and color: only the look, so they can always be changed (also when the habit has logs).
            Lists: utils/habitLooks.js. Each option is a button; aria-pressed marks the chosen one. */}
        <div className="form__field">
          Ikona
          <div className="look-picker" role="group" aria-label="Ikona">
            <button
              type="button"
              className="look-picker__option look-picker__option--none"
              aria-pressed={form.icon === null}
              onClick={() => updateField('icon', null)}
            >
              Brak
            </button>
            {HABIT_ICONS.map((icon) => (
              <button
                key={icon}
                type="button"
                className="look-picker__option"
                aria-pressed={form.icon === icon}
                onClick={() => updateField('icon', icon)}
              >
                {icon}
              </button>
            ))}
          </div>
        </div>

        {/* The color is the background of the icon, so it is offered only with an icon;
            every option shows the chosen icon on that color. */}
        {form.icon && (
          <div className="form__field">
            Kolor
            <div className="look-picker" role="group" aria-label="Kolor">
              <button
                type="button"
                className="look-picker__option look-picker__option--gray"
                aria-pressed={form.color === null}
                aria-label="szary (domyślny)"
                onClick={() => updateField('color', null)}
              >
                {form.icon}
              </button>
              {HABIT_COLORS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  className={`look-picker__option habit-badge--${key}`}
                  aria-pressed={form.color === key}
                  aria-label={label}
                  onClick={() => updateField('color', key)}
                >
                  {form.icon}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="form__field">
          Rodzaj
          <div className="segmented" role="radiogroup" aria-label="Rodzaj">
            <label className="segmented__option">
              <input
                type="radio"
                name="kind"
                checked={!isAvoid}
                onChange={() => updateField('kind', 'do')}
              />
              <span>Wykonuj</span>
            </label>
            <label className="segmented__option">
              <input
                type="radio"
                name="kind"
                checked={isAvoid}
                onChange={() => updateField('kind', 'avoid')}
              />
              <span>Unikaj</span>
            </label>
          </div>
        </div>

        <div className="form__field">
          Jak często
          <div className="segmented" role="radiogroup" aria-label="Jak często">
            <label className="segmented__option">
              <input
                type="radio"
                name="frequency"
                checked={isDaily}
                onChange={() => updateField('daysPerWeek', 7)}
              />
              <span>Codziennie</span>
            </label>
            <label className="segmented__option">
              <input
                type="radio"
                name="frequency"
                checked={!isDaily}
                onChange={() => updateField('daysPerWeek', 3)}
              />
              <span>W tygodniu</span>
            </label>
          </div>
        </div>

        {!isDaily && (
          <label className="form__field">
            Ile razy w tygodniu
            <select
              value={form.daysPerWeek}
              onChange={(e) => updateField('daysPerWeek', Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5, 6].map((count) => (
                <option key={count} value={count}>
                  {count} {count === 1 ? 'dzień' : 'dni'}
                </option>
              ))}
            </select>
          </label>
        )}

        <ul className="list">
          <li>
            <label className="list-row">
              <span className="list-row__label">{isAvoid ? 'Limit liczbowy' : 'Cel liczbowy'}</span>
              <input
                type="checkbox"
                className="switch"
                checked={form.hasTarget}
                onChange={(e) => updateField('hasTarget', e.target.checked)}
              />
            </label>
          </li>
        </ul>

        {form.hasTarget && (
          <div className="form__row">
            <label className="form__field">
              Jednostka
              <input
                type="text"
                value={form.unit}
                onChange={(e) => updateField('unit', e.target.value)}
                maxLength={20}
                // at least one letter, like on the server: digits only ("1212") would look like a second number
                pattern=".*\p{L}.*"
                placeholder={isAvoid ? 'np. kawy' : 'np. ml'}
                required
                {...fieldProps('unit')}
              />
              <FieldError name="unit" errors={fieldErrors} />
            </label>
            <label className="form__field">
              {isAvoid ? 'Limit dzienny' : 'Cel dzienny'}
              <input
                type="number"
                inputMode="decimal"
                min="0"
                max="1000000"
                step="any"
                value={form.targetValue}
                onChange={(e) => updateField('targetValue', e.target.value)}
                placeholder={isAvoid ? 'np. 2' : 'np. 2000'}
                required
                {...fieldProps('targetValue')}
              />
              <FieldError name="targetValue" errors={fieldErrors} />
            </label>
          </div>
        )}

        <ul className="list">
          <li>
            <label className="list-row">
              <span className="list-row__label">Kara do skarbonki</span>
              <input
                type="checkbox"
                className="switch"
                checked={form.hasPenalty}
                onChange={(e) => updateField('hasPenalty', e.target.checked)}
              />
            </label>
          </li>
        </ul>

        {/* explains the switch before it is turned on, so the user knows what the jar is */}
        {!form.hasPenalty && (
          <p className="form__hint">
            Za każdy nieudany dzień wrzucasz ustaloną kwotę do prawdziwej skarbonki. Pieniądze motywują do regularności.
          </p>
        )}

        {form.hasPenalty && (
          <>
            <label className="form__field">
              Kara za nieudany dzień (zł)
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="10000"
                step="1"
                value={form.penaltyAmount}
                onChange={(e) => updateField('penaltyAmount', e.target.value)}
                placeholder="np. 10"
                required
                {...fieldProps('penaltyAmount')}
              />
              <FieldError name="penaltyAmount" errors={fieldErrors} />
            </label>
            <p className="form__hint">
              Za każdy nieudany (czerwony) dzień wrzucasz tę kwotę do prawdziwej skarbonki.{' '}
              {isDaily
                ? 'Dzień bez oznaczenia też staje się nieudany, gdy się skończy. '
                : `Dzień bez oznaczenia to dzień wolny, dopóki w tygodniu zostały dni wolne (${7 - form.daysPerWeek}). Kolejny staje się nieudany (poza pierwszym tygodniem nawyku). `}
              Ile jest do wrzucenia, zobaczysz na ekranie Dzisiaj.
            </p>
          </>
        )}

        {isEditing && savedHabit.hasLogs && (
          <p className="form__hint">
            Nawyk ma już wpisy. Zmiana rodzaju, częstotliwości, celu lub kary utworzy nowy nawyk, a obecny trafi
            do archiwum razem z historią. Nazwę, jednostkę, ikonę i kolor możesz zmieniać bez tego.
          </p>
        )}

        {error && <p className="form__error" role="alert">{error}</p>}

        <button type="submit" className="button button--block" disabled={isSubmitting}>
          {isSubmitting ? 'Zapisywanie…' : 'Zapisz nawyk'}
        </button>

        {isEditing && (
          <>
            <button
              type="button"
              className="button button--secondary button--block"
              onClick={handleArchiveToggle}
              disabled={isSubmitting}
            >
              {savedHabit.archived ? 'Przywróć nawyk' : 'Archiwizuj nawyk'}
            </button>
            <button
              type="button"
              className="button button--danger button--block"
              onClick={() => setQuestion('delete')}
              disabled={isSubmitting}
            >
              Usuń nawyk
            </button>
          </>
        )}

        <button type="button" className="button button--ghost button--block" onClick={() => navigate(-1)}>
          Anuluj
        </button>
      </form>

      {question === 'replace' && (
        <ConfirmSheet
          title="Zacząć nowy nawyk?"
          text={`Nowe zasady obowiązują od dziś, więc powstanie nowy nawyk. Obecny „${savedHabit.name}” trafi do archiwum razem z historią.`}
          confirmLabel="Zapisz jako nowy nawyk"
          onConfirm={handleReplace}
          onCancel={() => setQuestion(null)}
        />
      )}
      {question === 'delete' && (
        <ConfirmSheet
          title={`Usunąć nawyk „${savedHabit.name}”?`}
          text="Zniknie razem z całą historią. Tej operacji nie można cofnąć."
          confirmLabel="Usuń nawyk"
          isDanger
          onConfirm={handleDelete}
          onCancel={() => setQuestion(null)}
        />
      )}
    </section>
  )
}
