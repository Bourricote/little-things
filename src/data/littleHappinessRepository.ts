export type LittleHappiness = {
  stableId: string
  text: string
  title?: string
  localDate: string
  occurredAtUtc: string
  createdAtUtc: string
  updatedAtUtc: string
  schemaVersion: number
  photo?: PhotoMetadata
}

export type PhotoMetadata = {
  photoId: string
  mimeType: string
  byteSize: number
  width?: number
  height?: number
}

export type NewLittleHappiness = {
  text: string
  title?: string
  photo?: Blob | null
}

export type LittleHappinessRepository = {
  create(input: NewLittleHappiness): Promise<LittleHappiness>
  update(stableId: string, input: NewLittleHappiness): Promise<LittleHappiness>
  remove(stableId: string): Promise<void>
  getPhoto(stableId: string): Promise<Blob | undefined>
  listAll(): Promise<LittleHappiness[]>
  listByLocalDate(localDate: string): Promise<LittleHappiness[]>
  replaceAll(
    records: LittleHappiness[],
    photos: Array<{ stableId: string; blob: Blob }>
  ): Promise<void>
}

type RepositoryOptions = {
  databaseName?: string
  now?: () => Date
}

const DATABASE_VERSION = 2
const STORE_NAME = 'littleHappiness'
const PHOTO_STORE_NAME = 'littleHappinessPhotos'
const DEFAULT_DATABASE_NAME = 'little-things'
const MAX_PHOTO_SIZE = 10 * 1024 * 1024
const ACCEPTED_PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

function generateUuid(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'))
  return [
    hex.slice(0, 4).join(''),
    hex.slice(4, 6).join(''),
    hex.slice(6, 8).join(''),
    hex.slice(8, 10).join(''),
    hex.slice(10, 16).join(''),
  ].join('-')
}

export class LittleHappinessValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LittleHappinessValidationError'
  }
}

export class LittleHappinessStorageError extends Error {
  code: 'QUOTA_EXCEEDED' | 'STORAGE_UNAVAILABLE' | 'STORAGE_FAILED'
  cause: unknown

  constructor(
    message: string,
    code: 'QUOTA_EXCEEDED' | 'STORAGE_UNAVAILABLE' | 'STORAGE_FAILED',
    cause: unknown
  ) {
    super(message)
    this.name = 'LittleHappinessStorageError'
    this.code = code
    this.cause = cause
  }
}

function normalizeStorageError(error: unknown): unknown {
  if (error instanceof LittleHappinessStorageError) return error
  if (
    error instanceof DOMException &&
    (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')
  ) {
    return new LittleHappinessStorageError(
      'Le stockage local est saturé. Supprime des données ou exporte tes petits bonheurs.',
      'QUOTA_EXCEEDED',
      error
    )
  }
  if (error instanceof DOMException) {
    return new LittleHappinessStorageError(
      'Le stockage local est momentanément indisponible.',
      'STORAGE_UNAVAILABLE',
      error
    )
  }
  if (error instanceof Error) {
    return new LittleHappinessStorageError(
      'Impossible d’enregistrer les données locales.',
      'STORAGE_FAILED',
      error
    )
  }
  return error
}

function validateTextAndTitle(input: NewLittleHappiness) {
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
  return { text, title }
}

function validateStoredRecord(record: LittleHappiness) {
  if (
    !record ||
    typeof record.stableId !== 'string' ||
    typeof record.text !== 'string' ||
    typeof record.localDate !== 'string' ||
    typeof record.occurredAtUtc !== 'string' ||
    typeof record.createdAtUtc !== 'string' ||
    typeof record.updatedAtUtc !== 'string' ||
    typeof record.schemaVersion !== 'number'
  ) {
    throw new LittleHappinessValidationError(
      'Un petit bonheur enregistré est invalide. Aucun remplacement silencieux n’est effectué.'
    )
  }
}

async function validatePhoto(photo: Blob) {
  if (!(photo instanceof Blob)) {
    throw new LittleHappinessValidationError('La photo doit être un fichier.')
  }
  if (!ACCEPTED_PHOTO_TYPES.has(photo.type)) {
    throw new LittleHappinessValidationError(
      'Choisis une photo au format JPEG, PNG ou WebP.'
    )
  }
  if (photo.size > MAX_PHOTO_SIZE) {
    throw new LittleHappinessValidationError(
      'La photo ne peut pas dépasser 10 Mo.'
    )
  }

  const bytes = new Uint8Array(await photo.slice(0, 12).arrayBuffer())
  const isPng =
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
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  const isWebp =
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50

  if (
    (photo.type === 'image/png' && !isPng) ||
    (photo.type === 'image/jpeg' && !isJpeg) ||
    (photo.type === 'image/webp' && !isWebp)
  ) {
    throw new LittleHappinessValidationError(
      'Cette image est illisible ou son format est incorrect.'
    )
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
        if (!request.result.objectStoreNames.contains(STORE_NAME)) {
          const store = request.result.createObjectStore(STORE_NAME, {
            keyPath: 'stableId',
          })
          store.createIndex('localDate', 'localDate')
        }
        if (!request.result.objectStoreNames.contains(PHOTO_STORE_NAME)) {
          request.result.createObjectStore(PHOTO_STORE_NAME, {
            keyPath: 'stableId',
          })
        }
        if (request.transaction && request.result.objectStoreNames.contains(STORE_NAME)) {
          const store = request.transaction.objectStore(STORE_NAME)
          const getAllRequest = store.getAll()
          getAllRequest.onsuccess = () => {
            for (const record of getAllRequest.result as LittleHappiness[]) {
              if (record.schemaVersion !== DATABASE_VERSION) {
                store.put({ ...record, schemaVersion: DATABASE_VERSION })
              }
            }
          }
        }
      }
      request.onsuccess = () => {
        request.result.onversionchange = () => request.result.close()
        resolve(request.result)
      }
      request.onerror = () => reject(normalizeStorageError(request.error))
      request.onblocked = () =>
        reject(new LittleHappinessStorageError(
          'Le stockage local est déjà utilisé par une autre fenêtre.',
          'STORAGE_UNAVAILABLE',
          new Error('IndexedDB opening was blocked')
        ))
    })

    return databasePromise
  }

  return {
    async create(input) {
      const { text, title } = validateTextAndTitle(input)
      if (input.photo instanceof Blob) await validatePhoto(input.photo)

      const timestamp = now().toISOString()
      const record: LittleHappiness = {
        stableId: generateUuid(),
        text,
        ...(title ? { title } : {}),
        localDate: getLocalDate(new Date(timestamp)),
        occurredAtUtc: timestamp,
        createdAtUtc: timestamp,
        updatedAtUtc: timestamp,
        schemaVersion: DATABASE_VERSION,
        ...(input.photo
          ? {
              photo: {
                photoId: generateUuid(),
                mimeType: input.photo.type,
                byteSize: input.photo.size,
              },
            }
          : {}),
      }
      const database = await openDatabase()
      const photoBytes = input.photo
        ? await input.photo.arrayBuffer()
        : undefined

      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(
          [STORE_NAME, PHOTO_STORE_NAME],
          'readwrite'
        )
        transaction.objectStore(STORE_NAME).add(record)
        if (input.photo && photoBytes) {
          transaction
            .objectStore(PHOTO_STORE_NAME)
            .put({
              stableId: record.stableId,
              bytes: photoBytes,
              type: input.photo.type,
              size: input.photo.size,
              photoId: record.photo?.photoId,
            })
        }
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(normalizeStorageError(transaction.error))
        transaction.onabort = () => reject(normalizeStorageError(transaction.error))
      }).catch((error) => {
        throw normalizeStorageError(error)
      })

      return record
    },

    async update(stableId, input) {
      const { text, title } = validateTextAndTitle(input)
      if (input.photo instanceof Blob) await validatePhoto(input.photo)

      const photoBytes =
        input.photo instanceof Blob ? await input.photo.arrayBuffer() : undefined
      const database = await openDatabase()
      return await new Promise<LittleHappiness>((resolve, reject) => {
        const transaction = database.transaction(
          [STORE_NAME, PHOTO_STORE_NAME],
          'readwrite'
        )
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
          if (input.photo instanceof Blob) {
            updated.photo = {
              photoId: existing.photo?.photoId ?? generateUuid(),
              mimeType: input.photo.type,
              byteSize: input.photo.size,
            }
          } else if (input.photo === null) {
            delete updated.photo
          }
          store.put(updated)
          if (input.photo instanceof Blob && photoBytes) {
            transaction
              .objectStore(PHOTO_STORE_NAME)
              .put({
                stableId,
                bytes: photoBytes,
                type: input.photo.type,
                size: input.photo.size,
              })
          } else if (input.photo === null) {
            transaction.objectStore(PHOTO_STORE_NAME).delete(stableId)
          }
          transaction.oncomplete = () => resolve(updated)
        }
        transaction.onerror = () => reject(normalizeStorageError(transaction.error))
        transaction.onabort = () => reject(normalizeStorageError(transaction.error))
      })
    },

    async remove(stableId) {
      const database = await openDatabase()
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(
          [STORE_NAME, PHOTO_STORE_NAME],
          'readwrite'
        )
        transaction.objectStore(STORE_NAME).delete(stableId)
        transaction.objectStore(PHOTO_STORE_NAME).delete(stableId)
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(normalizeStorageError(transaction.error))
        transaction.onabort = () => reject(normalizeStorageError(transaction.error))
      })
    },

    async getPhoto(stableId) {
      const database = await openDatabase()
      return await new Promise<Blob | undefined>((resolve, reject) => {
        const transaction = database.transaction(PHOTO_STORE_NAME, 'readonly')
        const request = transaction.objectStore(PHOTO_STORE_NAME).get(stableId)
        request.onsuccess = () => {
          const record = request.result as
            | { stableId: string; bytes: ArrayBuffer; type: string; size: number }
            | undefined
          if (!record) {
            resolve(undefined)
            return
          }
          resolve(new Blob([record.bytes], { type: record.type }))
        }
        request.onerror = () => reject(normalizeStorageError(request.error))
      })
    },

    async listAll() {
      const database = await openDatabase()
      return await new Promise<LittleHappiness[]>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, 'readonly')
        const request = transaction.objectStore(STORE_NAME).getAll()
        request.onsuccess = () => {
          try {
            const records = request.result as LittleHappiness[]
            records.forEach(validateStoredRecord)
            resolve(
              records.sort(
              (a, b) =>
                b.localDate.localeCompare(a.localDate) ||
                b.createdAtUtc.localeCompare(a.createdAtUtc) ||
                a.stableId.localeCompare(b.stableId)
              )
            )
          } catch (error) {
            reject(error)
          }
        }
        request.onerror = () => reject(normalizeStorageError(request.error))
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
          try {
            const records = request.result as LittleHappiness[]
            records.forEach(validateStoredRecord)
            resolve(
              records.sort(
              (a, b) =>
                b.createdAtUtc.localeCompare(a.createdAtUtc) ||
                a.stableId.localeCompare(b.stableId)
              )
            )
          } catch (error) {
            reject(error)
          }
        }
        request.onerror = () => reject(normalizeStorageError(request.error))
      })

      return records
    },

    async replaceAll(records, photos) {
      records.forEach(validateStoredRecord)
      const ids = new Set<string>()
      for (const record of records) {
        if (ids.has(record.stableId)) {
          throw new LittleHappinessValidationError(
            'La restauration contient des identifiants dupliqués.'
          )
        }
        ids.add(record.stableId)
      }
      const photoIds = new Set<string>()
      const validatedPhotos: Array<{
        stableId: string
        bytes: ArrayBuffer
        type: string
        size: number
      }> = []
      for (const { stableId, blob } of photos) {
        if (!ids.has(stableId)) {
          throw new LittleHappinessValidationError(
            'Une photo ne correspond à aucun petit bonheur.'
          )
        }
        if (photoIds.has(stableId)) {
          throw new LittleHappinessValidationError(
            'La restauration contient des photos dupliquées.'
          )
        }
        photoIds.add(stableId)
        await validatePhoto(blob)
        validatedPhotos.push({
          stableId,
          bytes: await blob.arrayBuffer(),
          type: blob.type,
          size: blob.size,
        })
      }

      const database = await openDatabase()
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(
          [STORE_NAME, PHOTO_STORE_NAME],
          'readwrite'
        )
        const recordStore = transaction.objectStore(STORE_NAME)
        const photoStore = transaction.objectStore(PHOTO_STORE_NAME)
        recordStore.clear()
        photoStore.clear()
        for (const record of records) recordStore.put(record)
        for (const photo of validatedPhotos) photoStore.put(photo)
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(normalizeStorageError(transaction.error))
        transaction.onabort = () => reject(normalizeStorageError(transaction.error))
      })
    },
  }
}
