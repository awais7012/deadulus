import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { ToastProvider } from '@/components/shared/hooks.jsx'
import { ErrorBoundary } from '@/components/ui/feedback.jsx'
import './styles/globals.css'

// Mount order matters: the toast region must exist before any page can push a notification, and the
// outermost error boundary is the last line of defence for a render failure in a generated page.
const root = createRoot(document.getElementById('root'))

root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <ToastProvider timeout={5000}>
        <App />
      </ToastProvider>
    </ErrorBoundary>
  </React.StrictMode>,
)
