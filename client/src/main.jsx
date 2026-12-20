import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
// Self-hosted fonts (files are bundled by Vite, nothing is downloaded from Google).
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import './index.css'

// useTransitions={false}: by default the router changes the address in a React transition, i.e. a moment after
// the tap. In Safari the switches that depend on the address (Tydzień / Miesiąc, 7 dni / 30 dni) then kept
// showing the old option. Found in the manual tests on an iPhone (step 11b).
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter useTransitions={false}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
