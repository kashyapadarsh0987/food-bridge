import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { getLang, loadHindi, setCurrentLang } from './i18n/core'

// Load the Hindi words before the first paint if Hindi was picked last time.
const ready = getLang() === 'hi' ? loadHindi().catch(() => setCurrentLang('en')) : Promise.resolve()

ready.then(() =>
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
)
