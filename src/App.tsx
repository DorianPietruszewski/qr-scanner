import { useEffect, useState } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import LoginPage from './LoginPage'
import GamePage from './GamePage'
import './App.css'

interface AppProps {
  supabase: SupabaseClient
}

const App = ({ supabase }: AppProps) => {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setLoading(false)
    })

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) setAuthError(`Nie udało się odczytać sesji: ${error.message}`)
      setSession(data.session)
      setLoading(false)
    }).catch((error: unknown) => {
      if (!active) return
      console.error('Nie udało się odczytać sesji Supabase:', error)
      setAuthError('Nie udało się połączyć z Supabase. Odśwież stronę i spróbuj ponownie.')
      setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [supabase])

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) {
      console.error('Nie udało się wylogować:', error)
      setAuthError('Nie udało się wylogować. Spróbuj ponownie.')
    }
  }

  if (loading) {
    return <main className="status-page"><p>Ładowanie...</p></main>
  }

  if (authError) {
    return (
      <main className="status-page">
        <section className="status-card" role="alert">
          <h1>Problem z połączeniem</h1>
          <p>{authError}</p>
          <button type="button" onClick={() => window.location.reload()}>Odśwież</button>
        </section>
      </main>
    )
  }

  return session
    ? <GamePage client={supabase} session={session} onSignOut={signOut} />
    : <LoginPage supabase={supabase} />
}

export default App
