import 'fake-indexeddb/auto'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import JSZip from 'jszip'
import App from './App'
import { createLittleHappinessRepository } from './data/littleHappinessRepository'

describe('Little things PWA shell', () => {
  let repository: ReturnType<typeof createLittleHappinessRepository>

  beforeEach(() => {
    localStorage.clear()
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register: vi.fn().mockResolvedValue(undefined) },
    })
    repository = createLittleHappinessRepository({
      databaseName: `little-things-app-test-${crypto.randomUUID()}`,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('présente les quatre destinations principales', () => {
    render(<App repository={repository} />)

    expect(screen.getByRole('heading', { name: 'Aujourd’hui' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Aujourd’hui' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Journal' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Recherche' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Réglages' })).toBeInTheDocument()
  })

  it('change de vue depuis la navigation principale', () => {
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Journal' }))

    expect(screen.getByRole('heading', { name: 'Journal' })).toBeInTheDocument()
  })

  it('enregistre le Service Worker au chargement', () => {
    render(<App repository={repository} />)

    expect(navigator.serviceWorker.register).toHaveBeenCalledWith(
      `${import.meta.env.BASE_URL}sw.js`
    )
  })

  it('permet d’ajouter un petit bonheur sans titre à la date du jour', async () => {
    const getPhoto = vi.spyOn(repository, 'getPhoto').mockResolvedValue(undefined)
    render(<App repository={repository} />)

    fireEvent.click(
      await screen.findByRole('button', { name: 'Ajouter un petit bonheur' })
    )

    const now = new Date()
    const expectedDate = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-')
    expect(screen.getByLabelText('Date du petit bonheur')).toHaveValue(expectedDate)

    fireEvent.change(screen.getByLabelText('Ton petit bonheur'), {
      target: { value: 'Un café partagé avec une amie' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(await screen.findByRole('article')).toHaveTextContent(
      'Un café partagé avec une amie'
    )
    await vi.waitFor(() => expect(getPhoto).toHaveBeenCalled())
    expect(
      screen.queryByRole('img', { name: 'Photo indisponible' })
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Ton petit bonheur' })).not.toBeInTheDocument()
  })

  it('refuse une photo dont le format est interdit', async () => {
    render(<App repository={repository} />)

    fireEvent.click(
      await screen.findByRole('button', { name: 'Ajouter un petit bonheur' })
    )
    const photoInput = screen.getByLabelText('Photo (facultatif)')
    fireEvent.change(photoInput, {
      target: {
        files: [new File(['texte'], 'note.txt', { type: 'text/plain' })],
      },
    })

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Choisis une photo au format JPEG, PNG ou WebP.'
    )
  })

  it('prévisualise une photo valide puis permet de la retirer avant l’enregistrement', async () => {
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:photo-preview'),
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    })
    render(<App repository={repository} />)

    fireEvent.click(
      await screen.findByRole('button', { name: 'Ajouter un petit bonheur' })
    )
    fireEvent.change(screen.getByLabelText('Photo (facultatif)'), {
      target: {
        files: [new File(['png'], 'photo.png', { type: 'image/png' })],
      },
    })

    expect(screen.getByRole('img', { name: 'Aperçu de la photo' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retirer la photo' }))
    expect(screen.queryByRole('img', { name: 'Aperçu de la photo' })).not.toBeInTheDocument()
  })

  it('laisse choisir une photo depuis la galerie ou l’appareil photo', async () => {
    render(<App repository={repository} />)

    fireEvent.click(
      await screen.findByRole('button', { name: 'Ajouter un petit bonheur' })
    )

    expect(screen.getByLabelText('Photo (facultatif)')).not.toHaveAttribute('capture')
  })

  it('refuse une photo de plus de 10 Mo', async () => {
    render(<App repository={repository} />)

    fireEvent.click(
      await screen.findByRole('button', { name: 'Ajouter un petit bonheur' })
    )
    fireEvent.change(screen.getByLabelText('Photo (facultatif)'), {
      target: {
        files: [
          new File(
            [new Uint8Array(10 * 1024 * 1024 + 1)],
            'large.jpg',
            { type: 'image/jpeg' }
          ),
        ],
      },
    })

    expect(screen.getByRole('alert')).toHaveTextContent(
      'La photo ne peut pas dépasser 10 Mo.'
    )
  })

  it('affiche les petits bonheurs du Journal pour la date choisie', async () => {
    await repository.create({
      text: 'Un souvenir visible dans le Journal',
      title: 'Journal',
    })
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Journal' }))

    expect(await screen.findByText('Un souvenir visible dans le Journal')).toBeInTheDocument()
  })

  it('filtre les petits bonheurs du Journal par mois', async () => {
    await repository.create({ text: 'Souvenir de décembre' })
    await repository.replaceAll(
      [
        {
          stableId: '11111111-1111-4111-8111-111111111111',
          text: 'Souvenir de novembre',
          localDate: '2026-11-03',
          occurredAtUtc: '2026-11-03T12:00:00.000Z',
          createdAtUtc: '2026-11-03T12:00:00.000Z',
          updatedAtUtc: '2026-11-03T12:00:00.000Z',
          schemaVersion: 2,
        },
        {
          stableId: '22222222-2222-4222-8222-222222222222',
          text: 'Souvenir de décembre',
          localDate: '2026-12-03',
          occurredAtUtc: '2026-12-03T12:00:00.000Z',
          createdAtUtc: '2026-12-03T12:00:00.000Z',
          updatedAtUtc: '2026-12-03T12:00:00.000Z',
          schemaVersion: 2,
        },
      ],
      []
    )
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Journal' }))
    fireEvent.change(await screen.findByLabelText('Filtrer par mois'), {
      target: { value: '2026-12' },
    })

    expect(await screen.findByText('Souvenir de décembre')).toBeInTheDocument()
    expect(screen.queryByText('Souvenir de novembre')).not.toBeInTheDocument()
  })

  it('filtre les petits bonheurs pendant la saisie de la recherche', async () => {
    await repository.create({
      text: 'Une balade au bord du lac',
      title: 'Balade',
    })
    await repository.create({
      text: 'Un thé bien chaud',
      title: 'Pause',
    })
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Recherche' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher' }), {
      target: { value: 'lac' },
    })

    expect(await screen.findByText('Une balade au bord du lac')).toBeInTheDocument()
    expect(screen.queryByText('Un thé bien chaud')).not.toBeInTheDocument()
  })

  it('recherche aussi dans le titre', async () => {
    await repository.create({
      text: 'Une phrase ordinaire',
      title: 'Coucher de soleil',
    })
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Recherche' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher' }), {
      target: { value: 'soleil' },
    })

    expect(await screen.findByText('Coucher de soleil')).toBeInTheDocument()
  })

  it('affiche un état utile quand la recherche ne trouve aucun résultat', async () => {
    await repository.create({
      text: 'Un goûter partagé',
      title: 'Goûter',
    })
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Recherche' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher' }), {
      target: { value: 'introuvable' },
    })

    expect(await screen.findByRole('heading', { name: 'Aucun résultat' })).toBeInTheDocument()
    expect(screen.getByText(/Essaie un autre mot/)).toBeInTheDocument()
  })

  it('n’affiche pas un état vide pendant le chargement des résultats', async () => {
    vi.spyOn(repository, 'listAll').mockImplementation(
      () => new Promise(() => undefined)
    )
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Recherche' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher' }), {
      target: { value: 'goûter' },
    })

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Chargement des résultats'
    )
    expect(screen.queryByRole('heading', { name: 'Aucun résultat' })).not.toBeInTheDocument()
  })

  it('affiche une erreur si le chargement de la recherche échoue', async () => {
    vi.spyOn(repository, 'listAll').mockRejectedValue(
      new Error('stockage indisponible')
    )
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Recherche' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher' }), {
      target: { value: 'goûter' },
    })

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('Impossible de charger les résultats de recherche.')
  })

  it('trie les résultats par date locale décroissante puis ouvre leur détail', async () => {
    const recent = await repository.create({
      text: 'Souvenir récent',
      title: 'Le jour récent',
    })
    const older = await repository.create({
      text: 'Souvenir ancien',
      title: 'Le jour ancien',
    })
    await repository.replaceAll(
      [
        { ...older, localDate: '2026-12-07' },
        { ...recent, localDate: '2026-12-08' },
      ],
      []
    )
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Recherche' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher' }), {
      target: { value: 'Souvenir' },
    })

    const recentButton = await screen.findByRole('button', {
      name: /Le jour récent/,
    })
    const olderButton = screen.getByRole('button', { name: /Le jour ancien/ })
    expect(
      recentButton.compareDocumentPosition(olderButton) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).not.toBe(0)

    fireEvent.click(recentButton)

    expect(await screen.findByRole('heading', { name: 'Le jour récent' })).toBeInTheDocument()
    expect(
      screen.getByRole('region', { name: 'Détail du petit bonheur' })
    ).toHaveTextContent('Souvenir récent')
  })

  it('consulte, modifie puis supprime un petit bonheur depuis le Journal', async () => {
    await repository.create({
      text: 'Texte à modifier',
      title: 'Titre initial',
    })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Journal' }))
    fireEvent.click(await screen.findByRole('button', { name: /Titre initial/ }))

    expect(screen.getByRole('heading', { name: 'Titre initial' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }))
    fireEvent.change(screen.getByLabelText('Titre (facultatif)'), {
      target: { value: 'Titre modifié' },
    })
    fireEvent.change(screen.getByLabelText('Ton petit bonheur'), {
      target: { value: 'Texte modifié' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(await screen.findByRole('heading', { name: 'Titre modifié' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }))

    expect(await screen.findByText('Aucun petit bonheur à cette date')).toBeInTheDocument()
  })

  it('configure l’heure du rappel du soir à 20 h 30 par défaut puis la mémorise', () => {
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))

    const reminderTime = screen.getByLabelText('Heure locale')
    expect(reminderTime).toHaveValue('20:30')
    fireEvent.change(reminderTime, { target: { value: '21:15' } })
    expect(reminderTime).toHaveValue('21:15')
    expect(localStorage.getItem('little-things-reminder-time')).toBe('21:15')
  })

  it('demande l’autorisation des notifications locales', async () => {
    const requestPermission = vi.fn().mockResolvedValue('granted')
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: Object.assign(
        function Notification() {},
        { requestPermission, permission: 'default' }
      ),
    })
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))
    fireEvent.click(screen.getByRole('button', { name: 'Autoriser les notifications' }))

    await vi.waitFor(() => expect(requestPermission).toHaveBeenCalled())
  })

  it('prévalide une archive avec une photo manquante et annonce son placeholder', async () => {
    const zip = new JSZip()
    const record = {
      stableId: '11111111-1111-4111-8111-111111111111',
      text: 'Souvenir avec photo manquante',
      localDate: '2026-12-08',
      occurredAtUtc: '2026-12-08T12:00:00.000Z',
      createdAtUtc: '2026-12-08T12:00:00.000Z',
      updatedAtUtc: '2026-12-08T12:00:00.000Z',
      schemaVersion: 2,
      photo: {
        photoId: '22222222-2222-4222-8222-222222222222',
        mimeType: 'image/png',
        byteSize: 8,
      },
    }
    zip.file('manifest.json', JSON.stringify({
      formatVersion: 1,
      appId: 'little-things',
      exportedAtUtc: '2026-12-08T12:00:00.000Z',
      dataSchemaVersion: 2,
      littleHappinessCount: 1,
      photoCount: 1,
      photos: [record.photo],
    }))
    zip.file('data/little-things.json', JSON.stringify([record], null, 2))
    const archive = await zip.generateAsync({ type: 'blob' })
    const archiveFile = new File([archive], 'little-things.zip', {
      type: 'application/zip',
    })
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))
    fireEvent.change(screen.getByLabelText('Restaurer une archive ZIP'), {
      target: { files: [archiveFile] },
    })

    expect(await screen.findByRole('status')).toHaveTextContent(
      '1 photo(s) en placeholder'
    )
  })

  it('rejette une photo manquante qui ne correspond à aucun petit bonheur', async () => {
    const zip = new JSZip()
    const record = {
      stableId: '11111111-1111-4111-8111-111111111111',
      text: 'Souvenir sans photo référencée',
      localDate: '2026-12-08',
      occurredAtUtc: '2026-12-08T12:00:00.000Z',
      createdAtUtc: '2026-12-08T12:00:00.000Z',
      updatedAtUtc: '2026-12-08T12:00:00.000Z',
      schemaVersion: 2,
    }
    zip.file('manifest.json', JSON.stringify({
      formatVersion: 1,
      appId: 'little-things',
      exportedAtUtc: '2026-12-08T12:00:00.000Z',
      dataSchemaVersion: 2,
      littleHappinessCount: 1,
      photoCount: 0,
      photos: [],
      missingPhotos: [{
        photoId: '22222222-2222-4222-8222-222222222222',
        mimeType: 'image/png',
        byteSize: 8,
      }],
    }))
    zip.file('data/little-things.json', JSON.stringify([record], null, 2))
    const archive = await zip.generateAsync({ type: 'blob' })
    const archiveFile = new File([archive], 'little-things.zip', {
      type: 'application/zip',
    })
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))
    fireEvent.change(screen.getByLabelText('Restaurer une archive ZIP'), {
      target: { files: [archiveFile] },
    })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Les photos manquantes de l’archive sont incohérentes.'
    )
  })

  it('exporte les données sans conserver une référence à une photo absente', async () => {
    const created = await repository.create({
      text: 'Souvenir exporté',
      photo: new Blob(
        [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
        { type: 'image/png' }
      ),
    })
    vi.spyOn(repository, 'getPhoto').mockResolvedValue(undefined)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    let archiveBlob: Blob | undefined
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn((blob: Blob) => {
        archiveBlob = blob
        return 'blob:little-things-archive'
      }),
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    })
    render(<App repository={repository} />)

    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))
    fireEvent.click(screen.getByRole('button', { name: 'Exporter' }))

    await vi.waitFor(() => expect(archiveBlob).toBeDefined())
    const zip = await JSZip.loadAsync(archiveBlob!)
    const manifest = JSON.parse(
      await zip.file('manifest.json')!.async('text')
    ) as {
      photoCount: number
      littleHappinessCount: number
      missingPhotos: Array<{ photoId: string }>
    }
    const records = JSON.parse(
      await zip.file('data/little-things.json')!.async('text')
    ) as Array<{ stableId: string; photo?: unknown }>

    expect(manifest).toMatchObject({
      littleHappinessCount: 1,
      photoCount: 0,
      missingPhotos: [
        expect.objectContaining({
          photoId: created.photo?.photoId,
        }),
      ],
    })
    expect(records).toEqual([
      expect.objectContaining({ stableId: created.stableId }),
    ])
    expect(records[0]).not.toHaveProperty('photo')
  })

  it('affiche tous les petits bonheurs du jour dès que le rappel est dû', async () => {
    vi.setSystemTime(new Date(2026, 11, 8, 21, 0))
    await repository.create({
      text: 'Un café avec une amie',
      title: 'Le café',
    })
    await repository.create({
      text: 'Une promenade au soleil',
    })
    render(<App repository={repository} />)

    const reminder = await screen.findByRole('region', { name: 'Rappel du soir' })
    expect(reminder).toHaveTextContent('Un café avec une amie')
    expect(reminder).toHaveTextContent('Une promenade au soleil')
  })

  it('réutilise les candidats lorsque moins de trois souvenirs restent préférés', async () => {
    vi.setSystemTime(new Date(2026, 11, 8, 21, 0))
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    const candidateA = await repository.create({ text: 'Souvenir évité A' })
    const candidateB = await repository.create({ text: 'Souvenir évité B' })
    const candidateC = await repository.create({ text: 'Souvenir évité C' })
    const candidateD = await repository.create({ text: 'Souvenir évité D' })
    const candidateE = await repository.create({ text: 'Souvenir préféré E' })
    const candidateF = await repository.create({ text: 'Souvenir préféré F' })
    await repository.replaceAll(
      [
        { ...candidateA, localDate: '2026-12-07' },
        { ...candidateB, localDate: '2026-12-06' },
        { ...candidateC, localDate: '2026-12-05' },
        { ...candidateD, localDate: '2026-12-04' },
        { ...candidateE, localDate: '2026-12-03' },
        { ...candidateF, localDate: '2026-12-02' },
      ],
      []
    )
    localStorage.setItem(
      'little-things-reminder-history',
      JSON.stringify([
        [candidateA.stableId, candidateB.stableId],
        [candidateC.stableId, candidateD.stableId],
      ])
    )

    render(<App repository={repository} />)

    const reminder = await screen.findByRole('region', { name: 'Rappel du soir' })
    expect(reminder.textContent).toMatch(/Souvenir (évité|préféré)/)
  })
})
