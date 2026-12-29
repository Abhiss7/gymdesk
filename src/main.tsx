import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import '@fontsource-variable/plus-jakarta-sans'
import './styles.css'
import App from './App'
import { Capacitor } from '@capacitor/core'
import { ToastProvider } from './lib/ui'
createRoot(document.getElementById('root')!).render(
  <StrictMode><ToastProvider><HashRouter><App /></HashRouter></ToastProvider></StrictMode>)
if ('serviceWorker' in navigator && import.meta.env.PROD && !Capacitor.isNativePlatform()) navigator.serviceWorker.register('./sw.js')
