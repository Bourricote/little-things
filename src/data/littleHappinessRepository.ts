export type LittleHappiness = {
  stableId: string
  text: string
  title?: string
  localDate: string
  occurredAtUtc: string
  createdAtUtc: string
  updatedAtUtc: string
  schemaVersion: number
}

export type NewLittleHappiness = {
  text: string
  title?: string
}

export type LittleHappinessRepository = {
  create(input: NewLittleHappiness): Promise<LittleHappiness>
  update(stableId: string, input: NewLittleHappiness): Promise<LittleHappiness>
  remove(stableId: string): Promise<void>
  listAll(): Promise<LittleHappiness[]>
  listByLocalDate(localDate: string): Promise<LittleHappiness[]>
}

type RepositoryOptions = {
  databaseName?: string
  now?: () => Date
}

const DATABASE_VERSION = 1
const STORE_NAME = 'littleHappiness'
const DEFAULT_DATABASE_NAME = 'little-things'

export class LittleHappinessValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LittleHappinessValidationError'
  }
}

export function getLocalDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

export function createLittleHappinessRepository(
  options: RepositoryOptions = {}
): LittleHappinessRepository {
  const databaseName = options.databaseName ?? DEFAULT_DATABASE_NAME
  const now = options.now ?? (() => new Date())
  let databasePromise: Promise<IDBDatabase> | undefined

  function openDatabase(): Promise<IDBDatabase> {
    if (databasePromise) return databasePromise

    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, DATABASE_VERSION)

      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore(STORE_NAME, {
          keyPath: 'stableId',
        })
        store.createIndex('localDate', 'localDate')
      }
      request.onsuccess = () => {
        request.result.onversionchange = () => request.result.close()
        resolve(request.result)
      }
      request.onerror = () => reject(request.error)
      request.onblocked = () => reject(new Error('IndexedDB opening was blocked'))
    })

    return databasePromise
  }

  return {
    async create(input) {
      const text = typeof input.text === 'string' ? input.text.trim() : ''
      if (!text) {
        throw new LittleHappinessValidationError('Le texte est obligatoire.')
      }
      if (text.length > 10_000) {
        throw new LittleHappinessValidationError(
          'Le texte ne peut pas dépasser 10 000 caractères.'
        )
      }

      let title: string | undefined
      if (input.title !== undefined) {
        if (typeof input.title !== 'string') {
          throw new LittleHappinessValidationError('Le titre doit être du texte.')
        }
        title = input.title.trim() || undefined
        if (title && title.length > 120) {
          throw new LittleHappinessValidationError(
            'Le titre ne peut pas dépasser 120 caractères.'
          )
        }
      }

      const timestamp = now().toISOString()
      const record: LittleHappiness = {
        stableId: crypto.randomUUID(),
        text,
        ...(title ? { title } : {}),
        localDate: getLocalDate(new Date(timestamp)),
        occurredAtUtc: timestamp,
        createdAtUtc: timestamp,
        updatedAtUtc: timestamp,
        schemaVersion: DATABASE_VERSION,
      }
      const database = await openDatabase()

      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, 'readwrite')
        transaction.objectStore(STORE_NAME).add(record)
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(transaction.error)
        transaction.onabort = () => reject(transaction.error)
      })

      return record
    },

    async update(stableId, input) {
      const text = typeof input.text === 'string' ? input.text.trim() : ''
      if (!text) {
        throw new LittleHappinessValidationError('Le texte est obligatoire.')
      }
      if (text.length > 10_000) {
        throw new LittleHappinessValidationError(
          'Le texte ne peut pas dépasser 10 000 caractères.'
        )
      }

      let title: string | undefined
      if (input.title !== undefined) {
        if (typeof input.title !== 'string') {
          throw new LittleHappinessValidationError('Le titre doit être du texte.')
        }
        title = input.title.trim() || undefined
        if (title && title.length > 120) {
          throw new LittleHappinessValidationError(
            'Le titre ne peut pas dépasser 120 caractères.'
          )
        }
      }

      const database = await openDatabase()
      return await new Promise<LittleHappiness>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, 'readwrite')
        const store = transaction.objectStore(STORE_NAME)
        const getRequest = store.get(stableId)

        getRequest.onsuccess = () => {
          const existing = getRequest.result as LittleHappiness | undefined
          if (!existing) {
            reject(new Error('Petit bonheur introuvable.'))
            return
          }

          const updated: LittleHappiness = {
            ...existing,
            text,
            ...(title ? { title } : {}),
            updatedAtUtc: now().toISOString(),
          }
          if (!title) delete updated.title
          store.put(updated)
          transaction.oncomplete = () => resolve(updated)
        }
        transaction.onerror = () => reject(transaction.error)
        transaction.onabort = () => reject(transaction.error)
      })
    },

    async remove(stableId) {
      const database = await openDatabase()
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, 'readwrite')
        transaction.objectStore(STORE_NAME).delete(stableId)
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(transaction.error)
        transaction.onabort = () => reject(transaction.error)
      })
    },

    async listAll() {
      const database = await openDatabase()
      return await new Promise<LittleHappiness[]>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, 'readonly')
        const request = transaction.objectStore(STORE_NAME).getAll()
        request.onsuccess = () => {
          resolve(
            (request.result as LittleHappiness[]).sort(
              (a, b) =>
                b.localDate.localeCompare(a.localDate) ||
                b.createdAtUtc.localeCompare(a.createdAtUtc) ||
                a.stableId.localeCompare(b.stableId)
            )
          )
        }
        request.onerror = () => reject(request.error)
      })
    },

    async listByLocalDate(localDate) {
      const database = await openDatabase()
      const records = await new Promise<LittleHappiness[]>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, 'readonly')
        const request = transaction
          .objectStore(STORE_NAME)
          .index('localDate')
          .getAll(localDate)
        request.onsuccess = () => {
          resolve(
            (request.result as LittleHappiness[]).sort(
              (a, b) =>
                b.createdAtUtc.localeCompare(a.createdAtUtc) ||
                a.stableId.localeCompare(b.stableId)
            )
          )
        }
        request.onerror = () => reject(request.error)
      })

      return records
    },
  }
}
