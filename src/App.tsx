import { useEffect, useRef, useState, type FormEvent } from 'react'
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

function EntryPhoto({
  repository,
  stableId,
  className,
}: {
  repository: LittleHappinessRepository
  stableId: string
  className: string
}) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [isUnreadable, setIsUnreadable] = useState(false)

  useEffect(() => {
    let isCurrent = true
    let objectUrl: string | undefined
    void repository.getPhoto(stableId).then(
      (photo) => {
        if (!isCurrent) return
        if (!photo) {
          setIsUnreadable(false)
          setPhotoUrl(null)
          return
        }
        if (typeof URL.createObjectURL === 'function') {
          objectUrl = URL.createObjectURL(photo)
          setPhotoUrl(objectUrl)
        } else {
          setPhotoUrl(null)
        }
      },
      () => {
        if (isCurrent) setPhotoUrl(null)
      }
    )

    return () => {
      isCurrent = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [repository, stableId])

  if (!photoUrl || isUnreadable) {
    return (
      <div className={`${className} photo-placeholder`} role="img" aria-label="Photo indisponible">
        Photo indisponible
      </div>
    )
  }

  return (
    <img
      className={className}
      src={photoUrl}
      alt="Photo du petit bonheur"
      onError={() => setIsUnreadable(true)}
    />
  )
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
  const [journalEntries, setJournalEntries] = useState<LittleHappiness[]>([])
  const [isJournalLoading, setIsJournalLoading] = useState(false)
  const [journalDate, setJournalDate] = useState('')
  const [selectedEntry, setSelectedEntry] = useState<LittleHappiness | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editText, setEditText] = useState('')
  const [isAddFormOpen, setIsAddFormOpen] = useState(false)
  const [text, setText] = useState('')
  const [title, setTitle] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null)
  const [removeCurrentPhoto, setRemoveCurrentPhoto] = useState(false)
  const selectedEntryId = useRef<string | null>(null)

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

  useEffect(() => {
    if (activeView !== 'Journal') return

    let isCurrent = true
    void repository.listAll().then(
      (entries) => {
        if (isCurrent) {
          setJournalEntries(entries)
          setIsJournalLoading(false)
        }
      },
      () => {
        if (isCurrent) {
          setError('Impossible de charger le journal.')
          setIsJournalLoading(false)
        }
      }
    )

    return () => {
      isCurrent = false
    }
  }, [activeView, repository])

  async function saveLittleHappiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setIsSaving(true)

    try {
      const created = await repository.create({
        text,
        ...(title.trim() ? { title } : {}),
        ...(photoFile ? { photo: photoFile } : {}),
      })
      setTodayEntries((entries) => [created, ...entries])
      setText('')
      setTitle('')
      setPhotoFile(null)
      if (photoPreviewUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(photoPreviewUrl)
      }
      setPhotoPreviewUrl(null)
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
    setPhotoFile(null)
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl)
    setPhotoPreviewUrl(null)
    setError(null)
  }

  function choosePhoto(file: File | undefined) {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoFile(null)
      if (photoPreviewUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(photoPreviewUrl)
      }
      setPhotoPreviewUrl(null)
      setError('Choisis une photo au format JPEG, PNG ou WebP.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setPhotoFile(null)
      if (photoPreviewUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(photoPreviewUrl)
      }
      setPhotoPreviewUrl(null)
      setError('La photo ne peut pas dépasser 10 Mo.')
      return
    }

    setError(null)
    setPhotoFile(file)
    setRemoveCurrentPhoto(false)
    if (typeof URL.createObjectURL === 'function') {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl)
      setPhotoPreviewUrl(URL.createObjectURL(file))
    }
  }

  function removePhotoBeforeSave() {
    setPhotoFile(null)
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl)
    setPhotoPreviewUrl(null)
    setRemoveCurrentPhoto(true)
  }

  function cancelEditing() {
    setIsEditing(false)
    selectedEntryId.current = null
    setPhotoFile(null)
    setRemoveCurrentPhoto(false)
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl)
    setPhotoPreviewUrl(null)
  }

  function openJournalEntry(entry: LittleHappiness) {
    selectedEntryId.current = entry.stableId
    setSelectedEntry(entry)
    setIsEditing(false)
  }

  function startEditing(entry: LittleHappiness) {
    selectedEntryId.current = entry.stableId
    setSelectedEntry(entry)
    setEditTitle(entry.title ?? '')
    setEditText(entry.text)
    setPhotoFile(null)
    setRemoveCurrentPhoto(false)
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl)
    setPhotoPreviewUrl(null)
    void repository.getPhoto(entry.stableId).then((photo) => {
      if (
        selectedEntryId.current === entry.stableId &&
        photo &&
        typeof URL.createObjectURL === 'function'
      ) {
        setPhotoPreviewUrl(URL.createObjectURL(photo))
      }
    })
    setIsEditing(true)
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedEntry) return

    setError(null)
    setIsSaving(true)
    try {
      const updated = await repository.update(selectedEntry.stableId, {
        text: editText,
        ...(editTitle.trim() ? { title: editTitle } : {}),
        ...(photoFile
          ? { photo: photoFile }
          : removeCurrentPhoto
            ? { photo: null }
            : {}),
      })
      setJournalEntries((entries) =>
        entries.map((entry) =>
          entry.stableId === updated.stableId ? updated : entry
        )
      )
      setTodayEntries((entries) =>
        entries.map((entry) =>
          entry.stableId === updated.stableId ? updated : entry
        )
      )
      setSelectedEntry(updated)
      if (photoPreviewUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(photoPreviewUrl)
      }
      setPhotoPreviewUrl(null)
      setPhotoFile(null)
      setRemoveCurrentPhoto(false)
      setIsEditing(false)
    } catch (saveError) {
      setError(
        saveError instanceof LittleHappinessValidationError
          ? saveError.message
          : 'Impossible de modifier ce petit bonheur.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function removeEntry(entry: LittleHappiness) {
    if (!window.confirm('Supprimer définitivement ce petit bonheur ?')) return

    setError(null)
    setIsSaving(true)
    try {
      await repository.remove(entry.stableId)
      setJournalEntries((entries) =>
        entries.filter((candidate) => candidate.stableId !== entry.stableId)
      )
      setTodayEntries((entries) =>
        entries.filter((candidate) => candidate.stableId !== entry.stableId)
      )
      setSelectedEntry(null)
      selectedEntryId.current = null
      setIsEditing(false)
    } catch {
      setError('Impossible de supprimer ce petit bonheur.')
    } finally {
      setIsSaving(false)
    }
  }

  const filteredJournalEntries = journalDate
    ? journalEntries.filter((entry) => entry.localDate === journalDate)
    : journalEntries
  const journalGroups = filteredJournalEntries.reduce<Array<{
    localDate: string
    entries: LittleHappiness[]
  }>>((groups, entry) => {
    const existing = groups.find((group) => group.localDate === entry.localDate)
    if (existing) {
      existing.entries.push(entry)
    } else {
      groups.push({ localDate: entry.localDate, entries: [entry] })
    }
    return groups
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
                        <EntryPhoto
                          repository={repository}
                          stableId={entry.stableId}
                          className="happiness-photo"
                        />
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
                <label htmlFor="happiness-photo">Photo (facultatif)</label>
                <input
                  id="happiness-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  onChange={(event) => choosePhoto(event.target.files?.[0])}
                />
                {photoPreviewUrl && (
                  <div className="photo-preview">
                    <img src={photoPreviewUrl} alt="Aperçu de la photo" />
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={removePhotoBeforeSave}
                    >
                      Retirer la photo
                    </button>
                  </div>
                )}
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
          <section className="journal-panel" aria-label="Journal des petits bonheurs">
            <div className="journal-filter">
              <label htmlFor="journal-date">Filtrer par date</label>
              <input
                id="journal-date"
                type="date"
                value={journalDate}
                onChange={(event) => {
                  setJournalDate(event.target.value)
                  setSelectedEntry(null)
                  setIsEditing(false)
                }}
              />
            </div>

            {isJournalLoading && (
              <p className="muted" role="status">Chargement du journal…</p>
            )}
            {!isJournalLoading && filteredJournalEntries.length === 0 && (
              <div className="empty-state journal-empty">
                <h2>Aucun petit bonheur à cette date</h2>
                <p>Choisis une autre date pour parcourir ton journal.</p>
              </div>
            )}
            {!isJournalLoading && filteredJournalEntries.length > 0 && (
              <div className="journal-groups">
                {journalGroups.map((group) => (
                  <section key={group.localDate} className="journal-group">
                    <h2>{group.localDate}</h2>
                    <ul className="journal-list">
                      {group.entries.map((entry) => (
                        <li key={entry.stableId}>
                          <button
                            type="button"
                            className="journal-entry"
                            onClick={() => openJournalEntry(entry)}
                          >
                            {entry.title && <strong>{entry.title}</strong>}
                            <span>{entry.text}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}

            {selectedEntry && (
              <section className="journal-detail" aria-label="Détail du petit bonheur">
                {isEditing ? (
                  <form className="happiness-form" onSubmit={saveEdit}>
                    <h2>Modifier le petit bonheur</h2>
                    <label htmlFor="edit-title">Titre (facultatif)</label>
                    <input
                      id="edit-title"
                      type="text"
                      maxLength={120}
                      value={editTitle}
                      onChange={(event) => setEditTitle(event.target.value)}
                    />
                    <label htmlFor="edit-text">Ton petit bonheur</label>
                    <textarea
                      id="edit-text"
                      required
                      maxLength={10_000}
                      value={editText}
                      onChange={(event) => setEditText(event.target.value)}
                    />
                    <label htmlFor="edit-photo">Photo (facultatif)</label>
                    <input
                      id="edit-photo"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      capture="environment"
                      onChange={(event) => choosePhoto(event.target.files?.[0])}
                    />
                    {photoPreviewUrl && (
                      <div className="photo-preview">
                        <img src={photoPreviewUrl} alt="Aperçu de la photo" />
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={removePhotoBeforeSave}
                        >
                          Retirer la photo
                        </button>
                      </div>
                    )}
                    {error && <p className="form-error" role="alert">{error}</p>}
                    <div className="form-actions">
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={cancelEditing}
                      >
                        Annuler
                      </button>
                      <button type="submit" className="primary-button" disabled={isSaving}>
                        {isSaving ? 'Enregistrement…' : 'Enregistrer'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    {selectedEntry.title && <h2>{selectedEntry.title}</h2>}
                    <EntryPhoto
                      repository={repository}
                      stableId={selectedEntry.stableId}
                      className="journal-detail-photo"
                    />
                    <p className="journal-detail-text">{selectedEntry.text}</p>
                    <time dateTime={selectedEntry.localDate}>{selectedEntry.localDate}</time>
                    {error && <p className="form-error" role="alert">{error}</p>}
                    <div className="form-actions">
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => removeEntry(selectedEntry)}
                        disabled={isSaving}
                      >
                        Supprimer
                      </button>
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => startEditing(selectedEntry)}
                      >
                        Modifier
                      </button>
                    </div>
                  </>
                )}
              </section>
            )}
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
