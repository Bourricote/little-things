import { useEffect, useState, type FormEvent } from 'react'
import './App.css'
import {
  createLittleHappinessRepository,
  getLocalDate,
  LittleHappinessValidationError,
  type LittleHappiness,
  type LittleHappinessRepository,
} from './data/littleHappinessRepository'

type View = 'Aujourd’hui' | 'Journal' | 'Recherche' | 'Réglages'

type AppProps = {
  repository?: LittleHappinessRepository
}

const destinations: Array<{ label: View; icon: string }> = [
  { label: 'Aujourd’hui', icon: '☀' },
  { label: 'Journal', icon: '▦' },
  { label: 'Recherche', icon: '⌕' },
  { label: 'Réglages', icon: '⚙' },
]

const defaultRepository = createLittleHappinessRepository()

function App({ repository = defaultRepository }: AppProps) {
  const [activeView, setActiveView] = useState<View>('Aujourd’hui')
  const [localDate] = useState(() => getLocalDate(new Date()))
  const [todayEntries, setTodayEntries] = useState<LittleHappiness[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isAddFormOpen, setIsAddFormOpen] = useState(false)
  const [text, setText] = useState('')
  const [title, setTitle] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js')
    }
  }, [])

  useEffect(() => {
    let isCurrent = true
    void repository.listByLocalDate(localDate).then(
      (entries) => {
        if (isCurrent) {
          setTodayEntries(entries)
          setIsLoading(false)
        }
      },
      () => {
        if (isCurrent) {
          setError('Impossible de charger les petits bonheurs. Réessaie plus tard.')
          setIsLoading(false)
        }
      }
    )

    return () => {
      isCurrent = false
    }
  }, [localDate, repository])

  async function saveLittleHappiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setIsSaving(true)

    try {
      const created = await repository.create({
        text,
        ...(title.trim() ? { title } : {}),
      })
      setTodayEntries((entries) => [created, ...entries])
      setText('')
      setTitle('')
      setIsAddFormOpen(false)
    } catch (saveError) {
      setError(
        saveError instanceof LittleHappinessValidationError
          ? saveError.message
          : 'Impossible d’enregistrer ce petit bonheur. Réessaie.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  function cancelAdding() {
    setIsAddFormOpen(false)
    setText('')
    setTitle('')
    setError(null)
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <span className="brand-mark" aria-hidden="true">LT</span>
        <span>Little things</span>
      </header>

      <main className="app-main">
        <h1>{activeView}</h1>
        {activeView === 'Aujourd’hui' && (
          <>
            {isLoading && <p className="muted" role="status">Chargement des petits bonheurs…</p>}
            {!isLoading && todayEntries.length === 0 && !isAddFormOpen && (
              <section className="empty-state" aria-label="Petit bonheur du jour">
                <div className="empty-illustration" aria-hidden="true">☀</div>
                <h2>Aucun petit bonheur aujourd’hui</h2>
                <p>Ajoute un souvenir agréable dès qu’il te vient.</p>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setIsAddFormOpen(true)}
                >
                  Ajouter un petit bonheur
                </button>
              </section>
            )}
            {!isLoading && todayEntries.length > 0 && (
              <section className="today-list" aria-label="Petits bonheurs du jour">
                <div className="today-list-header">
                  <h2>Petits bonheurs du jour</h2>
                  {!isAddFormOpen && (
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => setIsAddFormOpen(true)}
                    >
                      Ajouter un petit bonheur
                    </button>
                  )}
                </div>
                <ul>
                  {todayEntries.map((entry) => (
                    <li key={entry.stableId}>
                      <article className="happiness-card">
                        {entry.title && <h3>{entry.title}</h3>}
                        <p>{entry.text}</p>
                      </article>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {!isLoading && isAddFormOpen && (
              <form className="happiness-form" onSubmit={saveLittleHappiness}>
                <h2>Ajouter un petit bonheur</h2>
                <label htmlFor="happiness-date">Date du petit bonheur</label>
                <input id="happiness-date" type="date" value={localDate} readOnly />
                <label htmlFor="happiness-title">Titre (facultatif)</label>
                <input
                  id="happiness-title"
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
                <label htmlFor="happiness-text">Ton petit bonheur</label>
                <textarea
                  id="happiness-text"
                  required
                  maxLength={10_000}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
                {error && <p className="form-error" role="alert">{error}</p>}
                <div className="form-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={cancelAdding}
                  >
                    Annuler
                  </button>
                  <button type="submit" className="primary-button" disabled={isSaving}>
                    {isSaving ? 'Enregistrement…' : 'Enregistrer'}
                  </button>
                </div>
              </form>
            )}
            {error && !isAddFormOpen && <p className="form-error" role="alert">{error}</p>}
          </>
        )}
        {activeView === 'Journal' && (
          <section className="empty-state">
            <h2>Ton journal est prêt</h2>
            <p>Les petits bonheurs apparaitront ici, regroupés par date.</p>
          </section>
        )}
        {activeView === 'Recherche' && (
          <section className="search-panel">
            <label htmlFor="search">Rechercher</label>
            <input id="search" type="search" placeholder="Titre ou texte" />
            <p className="muted">Saisis quelques mots pour retrouver un souvenir.</p>
          </section>
        )}
        {activeView === 'Réglages' && (
          <section className="settings-list" aria-label="Sauvegarde">
            <button type="button">Exporter</button>
            <button type="button">Restaurer</button>
          </section>
        )}
      </main>

      <nav className="bottom-nav" aria-label="Navigation principale">
        {destinations.map(({ label, icon }) => (
          <button
            type="button"
            key={label}
            className={activeView === label ? 'nav-item active' : 'nav-item'}
            aria-current={activeView === label ? 'page' : undefined}
            onClick={() => setActiveView(label)}
          >
            <span className="nav-icon" aria-hidden="true">{icon}</span>
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

export default App
