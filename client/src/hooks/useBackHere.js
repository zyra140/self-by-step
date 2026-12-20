import { useLocation } from 'react-router-dom'

// State for a <Link> (or navigate), thanks to which the next page can go back exactly here (BackLink.jsx):
// the current address, so also the chosen month or period, and the name shown on the back link.
// The state of the current page goes along, so going back twice works too (Today -> habit -> History).
//   hash - optional id of the section to scroll to after coming back, e.g. '#jak-mi-idzie'
export function useBackHere(label, hash = '') {
  const { pathname, search, state } = useLocation()
  return { back: { to: pathname + search + hash, label, state } }
}
