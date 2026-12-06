import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import type { ReactNode } from 'react'
import './index.css'
import App from './App.tsx'
import ConfigurationError from './ConfigurationError'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Nie znaleziono elementu #root.')
}

const root = createRoot(rootElement)
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

const renderApp = (content: ReactNode) => {
  root.render(<StrictMode>{content}</StrictMode>)
}

if (!supabaseUrl || !supabaseAnonKey) {
  renderApp(<ConfigurationError />)
} else {
  const supabase = createClient(supabaseUrl, supabaseAnonKey)
  renderApp(<App supabase={supabase} />)
}
