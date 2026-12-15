import { useState } from 'react'
import { CONNECTION_ERROR } from '../api/client.js'
import Icon from './Icon.jsx'

// Shown instead of a page's content when its data could not be loaded, e.g. no internet
// or the server is off. "Spróbuj ponownie" loads the data again without reloading the app.
//   message - the error message (CONNECTION_ERROR from api/client.js gets its own title)
//   onRetry - loads the data again; may return a promise (the button is disabled until it ends)
export default function LoadError({ message, onRetry }) {
  const [isRetrying, setIsRetrying] = useState(false)
  const isOffline = message === CONNECTION_ERROR

  async function handleRetry() {
    setIsRetrying(true)
    try {
      await onRetry()
    } finally {
      setIsRetrying(false)
    }
  }

  return (
    <div className="card load-error" role="alert">
      <Icon name={isOffline ? 'offline' : 'close'} size={32} />
      <p className="load-error__title">{isOffline ? 'Brak połączenia z serwerem' : 'Nie udało się wczytać danych'}</p>
      <p className="load-error__text">{isOffline ? 'Sprawdź internet i spróbuj ponownie.' : message}</p>
      {onRetry && (
        <button type="button" className="button" onClick={handleRetry} disabled={isRetrying}>
          {isRetrying ? 'Łączenie…' : 'Spróbuj ponownie'}
        </button>
      )}
    </div>
  )
}
