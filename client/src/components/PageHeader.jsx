// Large page title (iOS style), with an optional small line above it
// (e.g. today's date) and an optional action on the right (e.g. a "+" button).
export default function PageHeader({ title, subtitle, action }) {
  return (
    <header className="page-header">
      <div>
        {subtitle && <p className="page-header__subtitle">{subtitle}</p>}
        <h1 className="page-header__title">{title}</h1>
      </div>
      {action}
    </header>
  )
}
