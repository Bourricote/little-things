import { useEffect, useRef, useState, type FormEvent } from 'react'
import JSZip from 'jszip'
import './App.css'
import {
  createLittleHappinessRepository,
  getLocalDate,
  LittleHappinessValidationError,
  LittleHappinessStorageError,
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
  hasPhoto,
  className,
}: {
  repository: LittleHappinessRepository
  stableId: string
  hasPhoto: boolean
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

  if (!hasPhoto) return null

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

async function isReadablePhotoBlob(photo: Blob) {
  const bytes = new Uint8Array(await photo.slice(0, 12).arrayBuffer())
  if (photo.type === 'image/png') {
    return bytes.length >= 8 &&
      bytes[0] === 0x89 && bytes[1] === 0x50 &&
      bytes[2] === 0x4e && bytes[3] === 0x47 &&
      bytes[4] === 0x0d && bytes[5] === 0x0a &&
      bytes[6] === 0x1a && bytes[7] === 0x0a
  }
  if (photo.type === 'image/jpeg') {
    return bytes.length >= 3 &&
      bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  }
  if (photo.type === 'image/webp') {
    return bytes.length >= 12 &&
      bytes[0] === 0x52 && bytes[1] === 0x49 &&
      bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 &&
      bytes[10] === 0x42 && bytes[11] === 0x50
  }
  return false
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
  const [localDate, setLocalDate] = useState(() => getLocalDate(new Date()))
  const [todayEntries, setTodayEntries] = useState<LittleHappiness[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [journalEntries, setJournalEntries] = useState<LittleHappiness[]>([])
  const [isJournalLoading, setIsJournalLoading] = useState(false)
  const [journalDate, setJournalDate] = useState('')
  const [journalMonth, setJournalMonth] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchEntries, setSearchEntries] = useState<LittleHappiness[]>([])
  const [isSearchLoading, setIsSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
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
  const [reminderTime, setReminderTime] = useState(
    () => localStorage.getItem('little-things-reminder-time') ?? '20:30'
  )
  const [reminderEntries, setReminderEntries] = useState<LittleHappiness[]>([])
  const [isReminderOpen, setIsReminderOpen] = useState(false)
  const [isBackingUp, setIsBackingUp] = useState(false)
  const [restoreSummary, setRestoreSummary] = useState<{
    count: number
    photoCount: number
    placeholderCount: number
  } | null>(null)
  const [restorePayload, setRestorePayload] = useState<{
    records: LittleHappiness[]
    photos: Array<{ stableId: string; blob: Blob }>
  } | null>(null)
  const selectedEntryId = useRef<string | null>(null)
  const reminderDateReserved = useRef<string | null>(null)

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
    }
  }, [])

  useEffect(() => {
    const refreshLocalDate = () => setLocalDate(getLocalDate(new Date()))
    refreshLocalDate()
    const interval = window.setInterval(refreshLocalDate, 30_000)
    document.addEventListener('visibilitychange', refreshLocalDate)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refreshLocalDate)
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
    const prepareReminder = async () => {
      const now = new Date()
      const [hour, minute] = reminderTime.split(':').map(Number)
      const due =
        now.getHours() > hour ||
        (now.getHours() === hour && now.getMinutes() >= minute)
      const lastShown = localStorage.getItem('little-things-last-reminder-date')
      if (
        !due ||
        lastShown === localDate ||
        reminderDateReserved.current === localDate
      ) return

      reminderDateReserved.current = localDate
      try {
        let entries = await repository.listByLocalDate(localDate)
        if (entries.length === 0) {
          const all = await repository.listAll()
          const [year, month, day] = localDate.split('-').map(Number)
          const start = new Date(year, month - 1, day - 7)
          const end = new Date(year, month - 1, day)
          const candidates = all.filter((entry) => {
            const date = new Date(`${entry.localDate}T12:00:00`)
            return date >= start && date < end
          })
          let history: string[][] = []
          try {
            const parsedHistory = JSON.parse(
              localStorage.getItem('little-things-reminder-history') ?? '[]'
            )
            if (
              Array.isArray(parsedHistory) &&
              parsedHistory.every((entry) =>
                Array.isArray(entry) &&
                entry.every((stableId) => typeof stableId === 'string')
              )
            ) {
              history = parsedHistory
            }
          } catch {
            history = []
          }
          const avoided = new Set(history.flat())
          const preferred = candidates.filter(
            (entry) => !avoided.has(entry.stableId)
          )
          const pool = preferred.length >= 3 ? preferred : candidates
          const shuffled = [...pool].sort(() => Math.random() - 0.5)
          entries = shuffled.slice(0, 3)
          if (entries.length > 0) {
            const historyEntry = entries.map((entry) => entry.stableId)
            localStorage.setItem(
              'little-things-reminder-history',
              JSON.stringify([historyEntry, ...(history ?? [])].slice(0, 2))
            )
          }
        }
        if (entries.length === 0) {
          if (reminderDateReserved.current === localDate) {
            reminderDateReserved.current = null
          }
          return
        }
        if (getLocalDate(new Date()) !== localDate) {
          if (reminderDateReserved.current === localDate) {
            reminderDateReserved.current = null
          }
          return
        }
        localStorage.setItem('little-things-last-reminder-date', localDate)
        setReminderEntries(entries)
        setIsReminderOpen(true)
      } catch {
        if (reminderDateReserved.current === localDate) {
          reminderDateReserved.current = null
        }
      }
    }

    void prepareReminder()
    const interval = window.setInterval(() => void prepareReminder(), 30_000)
    return () => window.clearInterval(interval)
  }, [localDate, reminderTime, repository])

  useEffect(() => {
    if (
      !('Notification' in window) ||
      window.Notification.permission !== 'granted'
    ) return

    const [hour, minute] = reminderTime.split(':').map(Number)
    const target = new Date()
    target.setHours(hour, minute, 0, 0)
    const delay = target.getTime() - Date.now()
    if (delay <= 0) return

    const scheduledDate = localStorage.getItem(
      'little-things-reminder-notification-date'
    )
    if (scheduledDate === localDate) return

    localStorage.setItem(
      'little-things-reminder-notification-date',
      localDate
    )
    const timeout = window.setTimeout(() => {
      if (getLocalDate(new Date()) !== localDate) return
      new window.Notification('Rappel du soir', {
        body: 'Prends un moment pour noter un petit bonheur.',
        tag: `little-things-reminder-${localDate}`,
      })
    }, delay)

    return () => window.clearTimeout(timeout)
  }, [localDate, reminderTime])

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

  useEffect(() => {
    if (activeView !== 'Recherche') return

    let isCurrent = true
    void repository.listAll().then(
      (entries) => {
        if (isCurrent) {
          setSearchEntries(entries)
          setIsSearchLoading(false)
          setSearchError(null)
        }
      },
      () => {
        if (isCurrent) {
          setIsSearchLoading(false)
          setSearchError('Impossible de charger les résultats de recherche.')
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
          : saveError instanceof LittleHappinessStorageError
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
          : saveError instanceof LittleHappinessStorageError
            ? saveError.message
            : 'Impossible de modifier ce petit bonheur.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function removeEntry(entry: LittleHappiness) {
    if (
      !window.confirm(
        'Supprimer définitivement ce petit bonheur et sa photo, s’il y en a une ?'
      )
    ) return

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

  async function exportArchive() {
    setError(null)
    setIsBackingUp(true)
    try {
      const records = await repository.listAll()
      const zip = new JSZip()
      const photosFolder = zip.folder('photos')
      if (!photosFolder) throw new Error('Impossible de créer le dossier photos.')

      const exportedRecords = records.map((record) => ({ ...record }))
      const photoManifest: Array<{
        photoId: string
        mimeType: string
        byteSize: number
        width?: number
        height?: number
      }> = []
      const missingPhotoManifest: typeof photoManifest = []
      let unreadableCount = 0

      for (const [index, record] of records.entries()) {
        if (!record.photo) continue
        const photo = await repository.getPhoto(record.stableId)
        if (!photo || photo.type !== record.photo.mimeType ||
            photo.size !== record.photo.byteSize ||
            !(await isReadablePhotoBlob(photo))) {
          unreadableCount += 1
          missingPhotoManifest.push({
            photoId: record.photo.photoId,
            mimeType: record.photo.mimeType,
            byteSize: record.photo.byteSize,
            ...(record.photo.width ? { width: record.photo.width } : {}),
            ...(record.photo.height ? { height: record.photo.height } : {}),
          })
          delete exportedRecords[index].photo
          continue
        }
        const extension =
          record.photo.mimeType === 'image/jpeg'
            ? 'jpg'
            : record.photo.mimeType === 'image/png'
              ? 'png'
              : 'webp'
        photosFolder.file(
          `${record.photo.photoId}.${extension}`,
          photo
        )
        photoManifest.push({
          photoId: record.photo.photoId,
          mimeType: record.photo.mimeType,
          byteSize: record.photo.byteSize,
          ...(record.photo.width ? { width: record.photo.width } : {}),
          ...(record.photo.height ? { height: record.photo.height } : {}),
        })
      }

      if (unreadableCount > 0) {
        const confirmed = window.confirm(
          `${unreadableCount} photo(s) sont illisibles. Continuer l’export sans ces photos ?`
        )
        if (!confirmed) return
      }

      const manifest = {
        formatVersion: 1,
        appId: 'little-things',
        exportedAtUtc: new Date().toISOString(),
        dataSchemaVersion: 2,
        littleHappinessCount: exportedRecords.length,
        photoCount: photoManifest.length,
        photos: photoManifest,
        missingPhotos: missingPhotoManifest,
      }
      zip.file('data/little-things.json', JSON.stringify(exportedRecords, null, 2))
      zip.file('manifest.json', JSON.stringify(manifest, null, 2))
      const archive = await zip.generateAsync({ type: 'blob' })
      const url = URL.createObjectURL(archive)
      const link = document.createElement('a')
      link.href = url
      link.download = `little-things-${getLocalDate(new Date())}.zip`
      link.click()
      URL.revokeObjectURL(url)
    } catch {
      setError('Impossible d’exporter les données.')
    } finally {
      setIsBackingUp(false)
    }
  }

  async function prepareRestore(file: File) {
    setError(null)
    setRestoreSummary(null)
    try {
      if (file.size > 1024 * 1024 * 1024) {
        throw new Error('Cette archive dépasse 1 Go.')
      }
      const zip = await JSZip.loadAsync(file)
      let decompressedSize = 0
      for (const entry of Object.values(zip.files)) {
        if (entry.dir) continue
        const entryBytes = await entry.async('uint8array')
        decompressedSize += entryBytes.byteLength
      }
      if (decompressedSize > 1024 * 1024 * 1024) {
        throw new Error('Cette archive dépasse 1 Go une fois décompressée.')
      }
      const manifestFile = zip.file('manifest.json')
      const dataFile = zip.file('data/little-things.json')
      if (!manifestFile || !dataFile) throw new Error('Archive incomplète.')
      const manifest = JSON.parse(await manifestFile.async('text')) as {
        formatVersion: number
        appId: string
        exportedAtUtc: string
        dataSchemaVersion: number
        littleHappinessCount: number
        photoCount: number
        photos: Array<{
          photoId: string
          mimeType: string
          byteSize: number
        }>
        missingPhotos?: Array<{
          photoId: string
          mimeType: string
          byteSize: number
        }>
      }
      if (
        manifest.formatVersion !== 1 ||
        manifest.appId !== 'little-things' ||
        ![1, 2].includes(manifest.dataSchemaVersion) ||
        typeof manifest.exportedAtUtc !== 'string' ||
        Number.isNaN(Date.parse(manifest.exportedAtUtc)) ||
        !Array.isArray(manifest.photos) ||
        (manifest.missingPhotos !== undefined &&
          !Array.isArray(manifest.missingPhotos))
      ) {
        throw new Error('Format ou version d’archive incompatible.')
      }
      const records = JSON.parse(await dataFile.async('text')) as LittleHappiness[]
      if (
        !Array.isArray(records) ||
        records.length !== manifest.littleHappinessCount ||
        manifest.photoCount !== manifest.photos.length
      ) {
        throw new Error('Le manifeste et les données sont incohérents.')
      }
      const ids = new Set<string>()
      const photoIds = new Map<
        string,
        { mimeType: string; byteSize: number }
      >()
      for (const record of records) {
        if (ids.has(record.stableId)) throw new Error('Identifiants dupliqués.')
        ids.add(record.stableId)
        if (
          !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(record.stableId) ||
          typeof record.text !== 'string' ||
          record.text.trim().length === 0 ||
          record.text.length > 10_000 ||
          typeof record.localDate !== 'string' ||
          typeof record.occurredAtUtc !== 'string' ||
          typeof record.createdAtUtc !== 'string' ||
          typeof record.updatedAtUtc !== 'string' ||
          ![1, 2].includes(record.schemaVersion) ||
          (record.title !== undefined &&
            (typeof record.title !== 'string' || record.title.length > 120)) ||
          !/^\d{4}-\d{2}-\d{2}$/.test(record.localDate) ||
          Number.isNaN(Date.parse(record.occurredAtUtc)) ||
          Number.isNaN(Date.parse(record.createdAtUtc)) ||
          Number.isNaN(Date.parse(record.updatedAtUtc))
        ) {
          throw new Error('Une donnée de l’archive est invalide.')
        }
        if (record.schemaVersion === 1) {
          record.schemaVersion = 2
        }
      }
      for (const photo of manifest.photos) {
        if (
          !photo ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(photo.photoId) ||
          !['image/jpeg', 'image/png', 'image/webp'].includes(photo.mimeType) ||
          typeof photo.byteSize !== 'number' ||
          photo.byteSize < 0 ||
          photo.byteSize > 10 * 1024 * 1024
        ) {
          throw new Error('Les métadonnées photo de l’archive sont incohérentes.')
        }
        if (photoIds.has(photo.photoId)) {
          throw new Error('Identifiants photo dupliqués.')
        }
        photoIds.set(photo.photoId, {
          mimeType: photo.mimeType,
          byteSize: photo.byteSize,
        })
      }
      for (const record of records) {
        if (!record.photo) continue
        const photoMetadata = photoIds.get(record.photo.photoId)
        if (
          !photoMetadata ||
          photoMetadata.mimeType !== record.photo.mimeType ||
          photoMetadata.byteSize !== record.photo.byteSize
        ) {
          throw new Error('Les références entre petits bonheurs et photos sont incohérentes.')
        }
      }
      for (const photoId of photoIds.keys()) {
        if (!records.some((record) => record.photo?.photoId === photoId)) {
          throw new Error('Le manifeste contient une photo sans petit bonheur associé.')
        }
      }
      const allowedPaths = new Set([
        'manifest.json',
        'data/little-things.json',
        'data/',
        'photos/',
        ...Array.from(photoIds.entries()).map(([photoId, metadata]) => {
          const extension =
            metadata.mimeType === 'image/jpeg'
              ? 'jpg'
              : metadata.mimeType === 'image/png'
                ? 'png'
                : 'webp'
          return `photos/${photoId}.${extension}`
        }),
      ])
      for (const entry of Object.values(zip.files)) {
        if (!allowedPaths.has(entry.name)) {
          throw new Error('L’archive contient un fichier inattendu.')
        }
      }
      const missingPhotoIds = new Set<string>()
      for (const missingPhoto of manifest.missingPhotos ?? []) {
        if (
          !missingPhoto ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(missingPhoto.photoId) ||
          !['image/jpeg', 'image/png', 'image/webp'].includes(missingPhoto.mimeType) ||
          typeof missingPhoto.byteSize !== 'number' ||
          missingPhoto.byteSize < 0 ||
          missingPhoto.byteSize > 10 * 1024 * 1024 ||
          photoIds.has(missingPhoto.photoId) ||
          missingPhotoIds.has(missingPhoto.photoId) ||
          !records.some((record) =>
            record.photo?.photoId === missingPhoto.photoId
          )
        ) {
          throw new Error('Les photos manquantes de l’archive sont incohérentes.')
        }
        missingPhotoIds.add(missingPhoto.photoId)
      }
      const photos: Array<{ stableId: string; blob: Blob }> = []
      let placeholderCount = manifest.missingPhotos?.length ?? 0
      for (const record of records) {
        if (!record.photo) continue
        const extension =
          record.photo.mimeType === 'image/jpeg'
            ? 'jpg'
            : record.photo.mimeType === 'image/png'
              ? 'png'
              : 'webp'
        const photoFile = zip.file(
          `photos/${record.photo.photoId}.${extension}`
        )
        if (!photoFile) {
          delete record.photo
          placeholderCount += 1
          continue
        }
        const bytes = await photoFile.async('uint8array')
        if (
          bytes.byteLength === 0 ||
          bytes.byteLength > 10 * 1024 * 1024 ||
          bytes.byteLength !== record.photo.byteSize
        ) {
          delete record.photo
          placeholderCount += 1
          continue
        }
        const isPng =
          record.photo.mimeType === 'image/png' &&
          bytes.length >= 8 &&
          bytes[0] === 0x89 &&
          bytes[1] === 0x50 &&
          bytes[2] === 0x4e &&
          bytes[3] === 0x47 &&
          bytes[4] === 0x0d &&
          bytes[5] === 0x0a &&
          bytes[6] === 0x1a &&
          bytes[7] === 0x0a
        const isJpeg =
          record.photo.mimeType === 'image/jpeg' &&
          bytes.length >= 3 &&
          bytes[0] === 0xff &&
          bytes[1] === 0xd8 &&
          bytes[2] === 0xff
        const isWebp =
          record.photo.mimeType === 'image/webp' &&
          bytes.length >= 12 &&
          bytes[0] === 0x52 &&
          bytes[1] === 0x49 &&
          bytes[2] === 0x46 &&
          bytes[3] === 0x46 &&
          bytes[8] === 0x57 &&
          bytes[9] === 0x45 &&
          bytes[10] === 0x42 &&
          bytes[11] === 0x50
        if (!isPng && !isJpeg && !isWebp) {
          delete record.photo
          placeholderCount += 1
          continue
        }
        photos.push({
          stableId: record.stableId,
          blob: new Blob([new Uint8Array(bytes)], {
            type: record.photo.mimeType,
          }),
        })
      }
      setRestorePayload({ records, photos })
      setRestoreSummary({
        count: records.length,
        photoCount: photos.length,
        placeholderCount,
      })
    } catch (restoreError) {
      setRestoreSummary(null)
      setError(
        restoreError instanceof Error
          ? restoreError.message
          : 'Impossible de lire cette archive.'
      )
    }
  }

  async function confirmRestore() {
    if (!restorePayload) return
    if (
      !window.confirm(
        'Remplacer toutes les données locales par cette archive ? Cette action est définitive.'
      )
    ) return
    setIsSaving(true)
    setError(null)
    try {
      const completedSummary = restoreSummary
      await repository.replaceAll(
        restorePayload.records,
        restorePayload.photos
      )
      setRestorePayload(null)
      setRestoreSummary(null)
      setTodayEntries(
        restorePayload.records.filter(
          (record) => record.localDate === localDate
        )
      )
      setJournalEntries(restorePayload.records)
      setError(null)
      window.alert(
        `Restauration terminée : ${restorePayload.records.length} petit(s) bonheur(s), ${restorePayload.photos.length} photo(s), ${completedSummary?.placeholderCount ?? 0} photo(s) en placeholder.`
      )
    } catch (restoreError) {
      setError(
        restoreError instanceof Error
          ? restoreError.message
          : 'La restauration a échoué et les données précédentes ont été conservées.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  const filteredJournalEntries = journalEntries.filter((entry) =>
    journalDate
      ? entry.localDate === journalDate
      : !journalMonth || entry.localDate.startsWith(journalMonth)
  )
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

  const normalizedSearch = searchQuery.trim().toLocaleLowerCase()
  const searchResults = normalizedSearch
    ? searchEntries.filter((entry) =>
        `${entry.title ?? ''}\n${entry.text}`
          .toLocaleLowerCase()
          .includes(normalizedSearch)
      )
    : []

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
            {isReminderOpen && reminderEntries.length > 0 && (
              <section className="reminder-card" aria-label="Rappel du soir">
                <h2>Ton rappel du soir</h2>
                <ul>
                  {reminderEntries.map((entry) => (
                    <li key={entry.stableId}>
                      {entry.title && <strong>{entry.title} — </strong>}
                      {entry.text}
                    </li>
                  ))}
                </ul>
                <div className="form-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setIsReminderOpen(false)}
                  >
                    Fermer
                  </button>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => setIsAddFormOpen(true)}
                  >
                    Ajouter un petit bonheur
                  </button>
                </div>
              </section>
            )}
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
                          hasPhoto={Boolean(entry.photo)}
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
              <label htmlFor="journal-month">Filtrer par mois</label>
              <input
                id="journal-month"
                type="month"
                value={journalMonth}
                onChange={(event) => {
                  setJournalMonth(event.target.value)
                  setJournalDate('')
                  setSelectedEntry(null)
                  setIsEditing(false)
                }}
              />
              <label htmlFor="journal-date">Filtrer par date</label>
              <input
                id="journal-date"
                type="date"
                value={journalDate}
                onChange={(event) => {
                  setJournalDate(event.target.value)
                  setJournalMonth('')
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
                            <span className="journal-entry-content">
                              <span>
                                {entry.title && <strong>{entry.title}</strong>}
                                <span>{entry.text}</span>
                              </span>
                              <EntryPhoto
                                repository={repository}
                                stableId={entry.stableId}
                                hasPhoto={Boolean(entry.photo)}
                                className="journal-entry-photo"
                              />
                            </span>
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
                      hasPhoto={Boolean(selectedEntry.photo)}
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
            <input
              id="search"
              type="search"
              placeholder="Titre ou texte"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
            {!normalizedSearch && (
              <p className="muted">Saisis quelques mots pour retrouver un souvenir.</p>
            )}
            {normalizedSearch && isSearchLoading && (
              <p className="muted" role="status">Chargement des résultats…</p>
            )}
            {normalizedSearch && searchError && (
              <p className="form-error" role="alert">{searchError}</p>
            )}
            {normalizedSearch && !isSearchLoading && !searchError && searchResults.length === 0 && (
              <div className="empty-state">
                <h2>Aucun résultat</h2>
                <p>Essaie un autre mot ou ouvre le Journal pour parcourir tes petits bonheurs.</p>
              </div>
            )}
            {normalizedSearch && !isSearchLoading && !searchError && searchResults.length > 0 && (
              <ul className="search-results">
                {searchResults.map((entry) => (
                  <li key={entry.stableId}>
                    <button
                      type="button"
                      className="search-result"
                      onClick={() => {
                        setActiveView('Journal')
                        openJournalEntry(entry)
                        setJournalDate('')
                      }}
                    >
                      {entry.title && <strong>{entry.title}</strong>}
                      <span>{entry.text}</span>
                      <time dateTime={entry.localDate}>{entry.localDate}</time>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        {activeView === 'Réglages' && (
          <section className="settings-list" aria-label="Sauvegarde">
            <h2>Rappel du soir</h2>
            <label htmlFor="reminder-time">Heure locale</label>
            <input
              id="reminder-time"
              type="time"
              value={reminderTime}
              onChange={(event) => {
                setReminderTime(event.target.value)
                localStorage.setItem(
                  'little-things-reminder-time',
                  event.target.value
                )
              }}
            />
            <button
              type="button"
              onClick={async () => {
                if ('Notification' in window) {
                  await Notification.requestPermission()
                }
              }}
            >
              Autoriser les notifications
            </button>
            <h2>Sauvegarde</h2>
            <button type="button" onClick={() => void exportArchive()} disabled={isBackingUp}>
              {isBackingUp ? 'Export en cours…' : 'Exporter'}
            </button>
            <label htmlFor="restore-file">Restaurer une archive ZIP</label>
            <input
              id="restore-file"
              type="file"
              accept=".zip,application/zip"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void prepareRestore(file)
              }}
            />
            {restoreSummary && (
              <div className="restore-summary" role="status">
                <p>
                  Archive prévalidée : {restoreSummary.count} petit(s) bonheur(s),{' '}
                  {restoreSummary.photoCount} photo(s) restaurée(s),{' '}
                  {restoreSummary.placeholderCount} photo(s) en placeholder.
                </p>
                <p>
                  Confirmez le remplacement complet des données locales.
                </p>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => void confirmRestore()}
                  disabled={isSaving}
                >
                  Remplacer les données locales
                </button>
              </div>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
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
            onClick={() => {
              if (label === 'Recherche') {
                setIsSearchLoading(true)
                setSearchError(null)
              }
              setActiveView(label)
            }}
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
