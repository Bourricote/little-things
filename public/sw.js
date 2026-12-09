const CACHE_NAME = 'little-things-shell-v4'
const APP_URL = self.registration.scope
const SHELL_URLS = [
  APP_URL,
  new URL('manifest.webmanifest', APP_URL).href,
  new URL('icon.svg', APP_URL).href,
]
const REMINDER_URL = new URL('#rappel', APP_URL).href

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(SHELL_URLS)
      const indexResponse = await fetch(APP_URL)
      const indexHtml = await indexResponse.text()
      const assetUrls = Array.from(
        indexHtml.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g),
        (match) => new URL(match[1], APP_URL).href
      )
      await cache.addAll(assetUrls)
    })
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return

  const requestUrl = new URL(event.request.url)
  if (requestUrl.origin !== self.location.origin) return

  event.respondWith(
    fetch(event.request).then(async (response) => {
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME)
        await cache.put(event.request, response.clone())
      }
      return response
    }).catch(async () => {
      const cached = await caches.match(event.request)
      if (cached) return cached

      if (event.request.mode === 'navigate') {
        return caches.match(APP_URL)
      }
      return Response.error()
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          return client.focus().then(() => {
            if ('navigate' in client) return client.navigate(REMINDER_URL)
          })
        }
      }
      return self.clients.openWindow(REMINDER_URL)
    })
  )
})
