import 'fake-indexeddb/auto'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { createLittleHappinessRepository } from './data/littleHappinessRepository'

describe('Little things PWA shell', () => {
  let repository: ReturnType<typeof createLittleHappinessRepository>

  beforeEach(() => {
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register: vi.fn().mockResolvedValue(undefined) },
    })
    repository = createLittleHappinessRepository({
      databaseName: `little-things-app-test-${crypto.randomUUID()}`,
    })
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

    expect(navigator.serviceWorker.register).toHaveBeenCalledWith('/sw.js')
  })

  it('permet d’ajouter un petit bonheur sans titre à la date du jour', async () => {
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
})
