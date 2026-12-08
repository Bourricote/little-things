import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createLittleHappinessRepository,
  LittleHappinessValidationError,
} from './littleHappinessRepository'

describe('repository des petits bonheurs', () => {
  let databaseName: string

  beforeEach(() => {
    databaseName = `little-things-repository-test-${crypto.randomUUID()}`
  })

  it('conserve un petit bonheur relisible avec son identité et ses dates', async () => {
    const now = new Date('2026-12-08T12:00:00.000Z')
    const firstRepository = createLittleHappinessRepository({
      databaseName,
      now: () => now,
    })
    const created = await firstRepository.create({
      text: '  Une promenade au soleil  ',
      title: '  Le parc  ',
    })

    const secondRepository = createLittleHappinessRepository({
      databaseName,
      now: () => now,
    })
    const today = await secondRepository.listByLocalDate('2026-12-08')

    expect(created).toMatchObject({
      text: 'Une promenade au soleil',
      title: 'Le parc',
      localDate: '2026-12-08',
      occurredAtUtc: '2026-12-08T12:00:00.000Z',
      createdAtUtc: '2026-12-08T12:00:00.000Z',
      updatedAtUtc: '2026-12-08T12:00:00.000Z',
      schemaVersion: 2,
    })
    expect(created.stableId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    )
    expect(today).toEqual([created])
  })

  it('génère une identité sans crypto.randomUUID sur les anciens navigateurs', async () => {
    const originalRandomUUID = crypto.randomUUID
    Object.defineProperty(crypto, 'randomUUID', {
      configurable: true,
      value: undefined,
    })

    try {
      const repository = createLittleHappinessRepository({ databaseName })
      const created = await repository.create({ text: 'Compatible avec Chrome mobile' })

      expect(created.stableId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      )
    } finally {
      Object.defineProperty(crypto, 'randomUUID', {
        configurable: true,
        value: originalRandomUUID,
      })
    }
  })

  it('refuse un texte vide sans écrire de petit bonheur', async () => {
    const repository = createLittleHappinessRepository({ databaseName })

    await expect(repository.create({ text: '   ' })).rejects.toBeInstanceOf(
      LittleHappinessValidationError
    )
    await expect(repository.listByLocalDate('2026-12-08')).resolves.toEqual([])
  })

  it('modifie un petit bonheur sans changer sa date locale', async () => {
    const createdAt = new Date('2026-12-08T12:00:00.000Z')
    const updatedAt = new Date('2026-12-08T18:30:00.000Z')
    let currentTime = createdAt
    const repository = createLittleHappinessRepository({
      databaseName,
      now: () => currentTime,
    })
    const created = await repository.create({
      text: 'Texte initial',
      title: 'Titre initial',
    })

    currentTime = updatedAt
    const updated = await repository.update(created.stableId, {
      text: 'Texte modifié',
      title: 'Titre modifié',
    })

    expect(updated).toMatchObject({
      stableId: created.stableId,
      text: 'Texte modifié',
      title: 'Titre modifié',
      localDate: '2026-12-08',
      occurredAtUtc: created.occurredAtUtc,
      createdAtUtc: created.createdAtUtc,
      updatedAtUtc: '2026-12-08T18:30:00.000Z',
    })
    await expect(repository.listByLocalDate('2026-12-08')).resolves.toEqual([
      updated,
    ])
  })

  it('supprime définitivement un petit bonheur', async () => {
    const repository = createLittleHappinessRepository({ databaseName })
    const created = await repository.create({ text: 'À supprimer' })

    await repository.remove(created.stableId)

    await expect(repository.listByLocalDate('2026-12-08')).resolves.toEqual([])
  })

  it('stocke une photo séparément et la supprime avec le petit bonheur', async () => {
    const repository = createLittleHappinessRepository({ databaseName })
    const photo = new Blob(
      [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
      { type: 'image/png' }
    )
    const created = await repository.create({
      text: 'Un moment accompagné',
      photo,
    })

    const storedPhoto = await repository.getPhoto(created.stableId)
    expect(storedPhoto).toBeDefined()
    expect(storedPhoto?.type).toBe('image/png')
    expect(storedPhoto?.size).toBe(8)
    expect(created.photo).toMatchObject({
      photoId: expect.any(String),
      mimeType: 'image/png',
      byteSize: 8,
    })

    await repository.remove(created.stableId)
    await expect(repository.getPhoto(created.stableId)).resolves.toBeUndefined()
  })

  it('remplace puis retire la photo d’un petit bonheur', async () => {
    const repository = createLittleHappinessRepository({ databaseName })
    const created = await repository.create({
      text: 'Une photo peut changer',
      photo: new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], {
        type: 'image/jpeg',
      }),
    })

    await repository.update(created.stableId, {
      text: created.text,
      photo: new Blob(
        [new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])],
        { type: 'image/webp' }
      ),
    })

    const replacement = await repository.getPhoto(created.stableId)
    expect(replacement?.type).toBe('image/webp')
    expect(replacement?.size).toBe(12)

    await repository.update(created.stableId, {
      text: created.text,
      photo: null,
    })
    await expect(repository.getPhoto(created.stableId)).resolves.toBeUndefined()
  })

  it('refuse un fichier nommé comme une image dont le contenu est illisible', async () => {
    const repository = createLittleHappinessRepository({ databaseName })

    await expect(
      repository.create({
        text: 'Photo trompeuse',
        photo: new Blob(['ceci est du texte'], { type: 'image/png' }),
      })
    ).rejects.toThrow('Cette image est illisible ou son format est incorrect.')
  })

  it('retire le titre quand une modification laisse le titre vide', async () => {
    const repository = createLittleHappinessRepository({ databaseName })
    const created = await repository.create({
      text: 'Avec titre',
      title: 'Titre temporaire',
    })

    const updated = await repository.update(created.stableId, {
      text: 'Sans titre',
    })

    expect(updated).not.toHaveProperty('title')
  })

  it('remplace toutes les données de façon atomique', async () => {
    const repository = createLittleHappinessRepository({ databaseName })
    await repository.create({ text: 'Ancienne donnée' })
    const restored = await repository.create({ text: 'Temporaire' })

    await repository.replaceAll(
      [{
        ...restored,
        stableId: '11111111-1111-4111-8111-111111111111',
        text: 'Donnée restaurée',
      }],
      []
    )

    await expect(repository.listAll()).resolves.toEqual([
      expect.objectContaining({
        stableId: '11111111-1111-4111-8111-111111111111',
        text: 'Donnée restaurée',
      }),
    ])
  })

  it('refuse une photo sans petit bonheur associé et conserve les données précédentes', async () => {
    const repository = createLittleHappinessRepository({ databaseName })
    await repository.create({ text: 'Ancienne donnée conservée' })
    const orphanPhoto = new Blob(
      [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
      { type: 'image/png' }
    )

    await expect(
      repository.replaceAll(
        [{
          stableId: '11111111-1111-4111-8111-111111111111',
          text: 'Nouvelle donnée',
          localDate: '2026-12-08',
          occurredAtUtc: '2026-12-08T12:00:00.000Z',
          createdAtUtc: '2026-12-08T12:00:00.000Z',
          updatedAtUtc: '2026-12-08T12:00:00.000Z',
          schemaVersion: 2,
        }],
        [{ stableId: '22222222-2222-4222-8222-222222222222', blob: orphanPhoto }]
      )
    ).rejects.toThrow('Une photo ne correspond à aucun petit bonheur.')

    await expect(repository.listAll()).resolves.toEqual([
      expect.objectContaining({ text: 'Ancienne donnée conservée' }),
    ])
  })

  it('normalise une erreur de quota en erreur utilisateur explicite', async () => {
    const repository = createLittleHappinessRepository({ databaseName })
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(() => {
      throw new DOMException('quota exceeded', 'QuotaExceededError')
    })

    await expect(
      repository.create({ text: 'Stockage saturé' })
    ).rejects.toMatchObject({
      code: 'QUOTA_EXCEEDED',
      cause: expect.any(DOMException),
    })
  })
})
