import { Link, useLocation } from 'react-router-dom'
import Icon from './Icon.jsx'

// "‹ Dzisiaj": the link above a page title that goes back to where the user came from.
// The link that opened this page says where that is (state={useBackHere('Dzisiaj')}, see hooks/useBackHere.js).
// Without it, e.g. when the page was opened from its address, the link leads to the default place (`to`, `label`).
export default function BackLink({ to, label }) {
  const back = useLocation().state?.back ?? { to, label }
  return (
    <Link to={back.to} state={back.state} className="back-link">
      <Icon name="chevronLeft" size={16} />
      {back.label}
    </Link>
  )
}
