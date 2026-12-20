// How the status of a day looks (an icon, so the meaning never depends on the color alone) and how it is
// called in legends and for screen readers. Used by StatusMark, WeekCard and WeekdayPage.
export const DAY_STATUSES = {
  done: { icon: 'check', label: 'udany' },
  failed: { icon: 'close', label: 'nieudany' },
  skipped: { icon: 'minus', label: 'pominięty lub odpoczynek' },
  empty: { icon: null, label: 'brak wpisu' }, // an empty ring
  open: { icon: null, label: 'jeszcze nieoznaczony' }, // today: a dashed ring
}
