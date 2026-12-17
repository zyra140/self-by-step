import Icon from './Icon.jsx'

// App logo: stairs in a navy rounded square.
export default function Logo({ size = 32 }) {
  return (
    <span className="logo" style={{ width: size, height: size }}>
      <Icon name="steps" size={size * 0.6} strokeWidth={2.5} />
    </span>
  )
}
