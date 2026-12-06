const ConfigurationError = () => (
  <main className="status-page">
    <section className="status-card">
      <h1>Brak konfiguracji Supabase</h1>
      <p>
        Ustaw <code>VITE_SUPABASE_URL</code> i <code>VITE_SUPABASE_ANON_KEY</code>
        w pliku <code>.env</code>, a następnie uruchom build ponownie.
      </p>
    </section>
  </main>
)

export default ConfigurationError
