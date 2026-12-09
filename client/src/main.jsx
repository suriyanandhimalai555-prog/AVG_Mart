import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import App from './App.jsx'
import './index.css'
import { GoogleOAuthProvider } from '@react-oauth/google'

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || ""

if (!googleClientId) {
  console.warn("⚠️ VITE_GOOGLE_CLIENT_ID is missing from environment variables!")
}

const PRIMARY = '#0B2A5B' // dark blue
const ACCENT = '#FF9933'  // saffron
const ERROR = '#FB7185'   // soft red

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Toaster
        position="top-right"
        gutter={10}
        containerStyle={{ top: 16, right: 16, left: 16 }}
        toastOptions={{
          duration: 3000,
          style: {
            background: PRIMARY,
            color: '#ffffff',
            fontFamily: 'inherit',
            fontSize: '13px',
            fontWeight: 600,
            lineHeight: 1.4,
            maxWidth: '380px',
            padding: '12px 18px',
            borderRadius: '16px',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderLeft: `5px solid ${ACCENT}`,
            boxShadow: '0 16px 32px -10px rgba(11, 42, 91, 0.55), 0 4px 10px rgba(0, 0, 0, 0.12)',
          },
          success: {
            duration: 2800,
            iconTheme: { primary: ACCENT, secondary: PRIMARY },
          },
          error: {
            duration: 4500,
            style: { borderLeft: `5px solid ${ERROR}` },
            iconTheme: { primary: ERROR, secondary: PRIMARY },
          },
          loading: {
            iconTheme: { primary: ACCENT, secondary: 'rgba(255, 255, 255, 0.25)' },
          },
        }}
      />
      {googleClientId ? (
        <GoogleOAuthProvider clientId={googleClientId}>
          <App />
        </GoogleOAuthProvider>
      ) : (
        <App />
      )}
    </BrowserRouter>
  </React.StrictMode>,
)