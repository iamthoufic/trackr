import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/hanken-grotesk/wght.css'
import './styles.css'
import { Root } from './Root'

createRoot(document.getElementById('root')!).render(<StrictMode><Root /></StrictMode>)

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
