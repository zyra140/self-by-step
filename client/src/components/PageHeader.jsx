import { usePageTitle } from '../hooks/usePageTitle.js'

// Large page title (iOS style), with an optional small line above it
// (e.g. today's date), an optional line below it (e.g. a greeting)
// and an optional action on the right (e.g. a "+" button).
// The title is also shown in the browser tab; `tabTitle` is needed only when the title is not plain text.
export default function PageHeader({ title, subtitle, note, action, tabTitle = title }) {
  usePageTitle(tabTitle)

  return (
    <header className="page-header">
      <div>
        {subtitle && <p className="page-header__subtitle">{subtitle}</p>}
        <h1 className="page-header__title">{title}</h1>
        {note && <p className="page-header__note">{note}</p>}
      </div>
      {action}
    </header>
  )
}
