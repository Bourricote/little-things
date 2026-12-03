import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

describe('Little things PWA shell', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register: vi.fn().mockResolvedValue(undefined) },
    })
  })

  it('présente les quatre destinations principales', () => {
    render(<App />)

    expect(screen.getByRole('heading', { name: 'Aujourd’hui' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Aujourd’hui' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Journal' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Recherche' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Réglages' })).toBeInTheDocument()
  })

  it('change de vue depuis la navigation principale', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Journal' }))

    expect(screen.getByRole('heading', { name: 'Journal' })).toBeInTheDocument()
  })

  it('enregistre le Service Worker au chargement', () => {
    render(<App />)

    expect(navigator.serviceWorker.register).toHaveBeenCalledWith('/sw.js')
  })
})
