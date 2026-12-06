import { useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import './LoginPage.css'

interface LoginPageProps {
  supabase: SupabaseClient
}

const EyeIcon = ({ hidden }: { hidden: boolean }) => (
  <svg
    viewBox="0 0 24 24"
    width="21"
    height="21"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M2.5 12s3.5-5.5 9.5-5.5 9.5 5.5 9.5 5.5-3.5 5.5-9.5 5.5S2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="2.5" />
    {hidden && <path d="M4 20 20 4" />}
  </svg>
)

const LoginPage = ({ supabase }: LoginPageProps) => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isSignUp, setIsSignUp] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    if (isSignUp && password !== confirmPassword) {
      setErrorMessage('Hasła nie są takie same.')
      setLoading(false)
      return
    }

    try {
      const { error, data } = isSignUp
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password })

      if (error) {
        const message = error.message.toLowerCase()
        if (message.includes('invalid login credentials')) {
          setErrorMessage('Niepoprawny email lub hasło.')
        } else if (message.includes('email not confirmed')) {
          setErrorMessage('Adres email nie został potwierdzony.')
        } else if (message.includes('already registered')) {
          setErrorMessage('Konto o takim adresie email już istnieje.')
        } else {
          setErrorMessage(error.message)
        }
      } else if (isSignUp) {
        if (data.session) {
          setSuccessMessage('Konto zostało utworzone.')
        } else {
          setSuccessMessage('Konto zostało utworzone. Sprawdź email, aby potwierdzić rejestrację.')
        }
      }
    } catch (error) {
      console.error('Nie udało się zalogować do Supabase:', error)
      setErrorMessage('Nie udało się połączyć z Supabase. Spróbuj ponownie.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-page">
      <div className="snowfall" aria-hidden="true">
        {Array.from({ length: 48 }, (_, index) => (
          <span
            key={index}
            style={{
              '--snow-left': `${(index * 29 + 3) % 100}%`,
              '--snow-delay': `${(index % 12) * -0.85}s`,
              '--snow-duration': `${6 + (index % 7)}s`,
              '--snow-size': `${3 + (index % 5)}px`,
              '--snow-sway': `${(index % 2 === 0 ? 1 : -1) * (10 + (index % 5) * 4)}px`,
            } as CSSProperties}
          />
        ))}
      </div>
      <section className={`login-card ${isSignUp ? 'signup-card' : 'signin-card'}`}>
        <img className="elf-decoration" src="/elf-z-laska.png" alt="" aria-hidden="true" />
        <br />
        <p className="login-eyebrow">{isSignUp ? 'Nowe konto' : 'Weeikołajki'}</p>
        <h1>{isSignUp ? <>Dołącz<br />do świąt</> : 'Skaner QR'}</h1>
        <p className="login-description">
          {isSignUp
            ? 'Utwórz konto, aby zacząć skanować kody i zdobywać punkty.'
            : 'Zaloguj się kontem używanym w grze, aby skanować kody i zdobywać punkty.'}
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            disabled={loading}
            aria-describedby="email-hint"
          />
          <p id="email-hint" className="email-hint">
            Podaj poprawny adres e-mail - możemy kontaktować się z Tobą w sprawie ewentualnych nagród!
          </p>

          <label htmlFor="password">Hasło</label>
          <div className="password-field">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={isSignUp ? 6 : undefined}
              required
              disabled={loading}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? 'Ukryj hasło' : 'Pokaż hasło'}
              aria-pressed={showPassword}
              disabled={loading}
            >
              <EyeIcon hidden={!showPassword} />
            </button>
          </div>

          {isSignUp && (
            <>
              <label htmlFor="confirm-password">Powtórz hasło</label>
              <div className="password-field">
                <input
                  id="confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  minLength={6}
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowConfirmPassword((current) => !current)}
                  aria-label={showConfirmPassword ? 'Ukryj potwierdzenie hasła' : 'Pokaż potwierdzenie hasła'}
                  aria-pressed={showConfirmPassword}
                  disabled={loading}
                >
                  <EyeIcon hidden={!showConfirmPassword} />
                </button>
              </div>
            </>
          )}

          {errorMessage && <p className="login-error" role="alert">{errorMessage}</p>}
          {successMessage && <p className="login-success" role="status">{successMessage}</p>}

          <button type="submit" disabled={loading}>
            {loading
              ? (isSignUp ? 'Tworzenie konta...' : 'Logowanie...')
              : (isSignUp ? 'Zarejestruj się' : 'Zaloguj się')}
          </button>
        </form>

        <button
          type="button"
          className="login-mode-button"
          disabled={loading}
          onClick={() => {
            setIsSignUp((current) => !current)
            setErrorMessage(null)
            setSuccessMessage(null)
            setConfirmPassword('')
            setShowPassword(false)
            setShowConfirmPassword(false)
          }}
        >
          {isSignUp ? 'Mam już konto — zaloguj się' : 'Nie mam konta — zarejestruj się'}
        </button>
      </section>
    </main>
  )
}

export default LoginPage
