import { DAY_STATUSES } from '../utils/dayStatuses.js'
import Icon from './Icon.jsx'

// A small round mark with the status of one day ('done', 'failed', ...). aria-hidden: the place that uses
// it also writes the status as text (a legend or a visually hidden label).
export default function StatusMark({ status }) {
  const { icon } = DAY_STATUSES[status]
  return (
    <span className={`status-mark status-mark--${status}`} aria-hidden="true">
      {icon && <Icon name={icon} size={16} />}
    </span>
  )
}
