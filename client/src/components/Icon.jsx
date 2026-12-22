// Small set of line icons drawn as inline SVG (no icon library needed).
// Every icon is a 24x24 drawing; `currentColor` makes it take the text color.
const PATHS = {
  today: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.5 2.5 2.5L16 9.5" />
    </>
  ),
  history: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  stats: <path d="M5 20v-8M12 20V5M19 20v-11" />,
  profile: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20c1.2-3.6 4-5.5 7-5.5s5.8 1.9 7 5.5" />
    </>
  ),
  // "Brak połączenia z serwerem" (LoadError): a cloud crossed out
  offline: <path d="M8.5 6.6A6 6 0 0 1 17.6 10a4 4 0 0 1 2.3 6.6M16.5 18H7a4.5 4.5 0 0 1-.9-8.9M4 4l16 16" />,
  logout: <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  close: <path d="M7 7l10 10M17 7 7 17" />, // "not done" on a habit tile
  minus: <path d="M7 12h10" />,
  skip: <path d="M6 6l6 6-6 6M13 6l6 6-6 6" />, // "skipped" (a planned rest day)
  trash: <path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13" />, // "Wyczyść" (delete the log)
  // three dots as filled circles (zero-length round lines rendered unevenly and looked crooked)
  more: (
    <g fill="currentColor" stroke="none">
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </g>
  ),
  // History calendar: a day that can no longer be edited / a day that can still be filled in
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  pencil: <path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4" />,
  // a habit marked automatically after the day ended
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  chevronLeft: <path d="m15 6-6 6 6 6" />,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  flame: (
    <path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.2 2.3-5 3.6-7.3.4 1.6 1.2 2.6 2.2 3.1C11.5 7.4 12.8 4.6 15 3c-.3 3 3.5 5.6 3.5 11.2 0 4.2-2.6 6.8-6.5 6.8Z" />
  ),
  // money jar (step 10b): the balance is hidden
  eyeOff: (
    <>
      <path d="M10.6 6.1A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-2.6 3.3M6.6 7.6C3.9 9.4 2.5 12 2.5 12S6 18 12 18c1.9 0 3.5-.6 4.9-1.5" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
    </>
  ),
  // ascending stairs, used in the logo ("step by step")
  steps: <path d="M4 19h5v-5h5V9h5V4" />,
}

export default function Icon({ name, size = 24, strokeWidth = 2 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}
