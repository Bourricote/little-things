const CACHE_NAME = 'little-things-shell-v2'
const SHELL_URLS = ['/', '/manifest.webmanifest', '/icon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(SHELL_URLS)
      const indexResponse = await fetch('/')
      const indexHtml = await indexResponse.text()
      const assetUrls = Array.from(
        indexHtml.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g),
        (match) => match[1]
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
    caches.match(event.request).then((cached) => {
      if (cached) return cached

      return fetch(event.request).then((response) => {
        return response
      }).catch(() => {
        if (event.request.mode === 'navigate') {
          return caches.match('/')
        }
        return Response.error()
      })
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
            if ('navigate' in client) return client.navigate('/#rappel')
          })
        }
      }
      return self.clients.openWindow('/#rappel')
    })
  )
})
