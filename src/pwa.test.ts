import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('PWA assets', () => {
  it('fournit un manifeste installable', async () => {
    const manifest = JSON.parse(
      await readFile(join(process.cwd(), 'public', 'manifest.webmanifest'), 'utf8')
    )

    expect(manifest.name).toBe('Little things')
    expect(manifest.start_url).toBe('./')
    expect(manifest.scope).toBe('./')
    expect(manifest.display).toBe('standalone')
    expect(manifest.background_color).toBe('#efebf4')
    expect(manifest.theme_color).toBe('#5d4b82')
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: './icon-192.png?v=2', sizes: '192x192' }),
        expect.objectContaining({ src: './icon-512.png?v=2', sizes: '512x512' }),
        expect.objectContaining({ src: './icon.svg?v=2', sizes: 'any' }),
      ])
    )
  })

  it('met le shell nécessaire hors ligne en cache', async () => {
    const serviceWorker = await readFile(
      join(process.cwd(), 'public', 'sw.js'),
      'utf8'
    )

    expect(serviceWorker).toContain("const CACHE_NAME = 'little-things-shell-v4'")
    expect(serviceWorker).toContain('const APP_URL = self.registration.scope')
    expect(serviceWorker).toContain("new URL('manifest.webmanifest', APP_URL).href")
    expect(serviceWorker).toContain('await fetch(APP_URL)')
    expect(serviceWorker).toContain("indexHtml.matchAll")
    expect(serviceWorker).toContain("cache.addAll(assetUrls)")
    expect(serviceWorker).toContain("fetch(event.request).then(async")
    expect(serviceWorker).toContain("cache.put(event.request")
  })
})
