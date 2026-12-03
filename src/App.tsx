import { useEffect, useState } from 'react'
import './App.css'

type View = 'Aujourd’hui' | 'Journal' | 'Recherche' | 'Réglages'

const destinations: Array<{ label: View; icon: string }> = [
  { label: 'Aujourd’hui', icon: '☀' },
  { label: 'Journal', icon: '▦' },
  { label: 'Recherche', icon: '⌕' },
  { label: 'Réglages', icon: '⚙' },
]

function App() {
  const [activeView, setActiveView] = useState<View>('Aujourd’hui')

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js')
    }
  }, [])

  return (
    <div className="app-shell">
      <header className="app-header">
        <span className="brand-mark" aria-hidden="true">LT</span>
        <span>Little things</span>
      </header>

      <main className="app-main">
        <h1>{activeView}</h1>
        {activeView === 'Aujourd’hui' && (
          <section className="empty-state" aria-label="Petit bonheur du jour">
            <div className="empty-illustration" aria-hidden="true">☀</div>
            <h2>Aucun petit bonheur aujourd’hui</h2>
            <p>Ajoute un souvenir agréable dès qu’il te vient.</p>
            <button type="button" className="primary-button">Ajouter un petit bonheur</button>
          </section>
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
