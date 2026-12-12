// Round avatar with the first letter of the user's name, or of the e-mail when there is no name.
// A simple replacement for an uploaded profile photo (photo upload is future work).
export default function Avatar({ name, email, size = 64 }) {
  const letter = (name || email || '?').trim().charAt(0).toUpperCase()

  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">
      {letter}
    </span>
  )
}
