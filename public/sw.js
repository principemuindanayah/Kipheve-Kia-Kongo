// Service Worker - Relógio Kongo (100% Funcional Offline: Android, iOS, Desktop e MacBook)
// Baseado no conhecimento do N'tothila TadiDiambuisu Evô TadiDiantedimisi
// Desenvolvido por Príncipe Muinda Na'Yah com ajuda da OpenAi e do Gemini

const CACHE_NAME = 'relogio-kongo-v14-layout';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.png',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './icon.svg',
  './favicon.ico',
  './widget/kongo_widget_info.xml',
  './widget/kongo_widget_layout.xml'
];

// Extrai scripts e folhas de estilo locais presentes no HTML (suporte automático a builds Vite com hash)
function extractLocalAssetUrls(htmlText, baseUrl) {
  const urls = new Set();
  try {
    const attrRegex = /(?:src|href)=["']([^"']+)["']/gi;
    let match;
    while ((match = attrRegex.exec(htmlText)) !== null) {
      const rawUrl = match[1];
      if (
        !rawUrl ||
        rawUrl.startsWith('data:') ||
        rawUrl.startsWith('blob:') ||
        rawUrl.startsWith('#') ||
        rawUrl.startsWith('mailto:') ||
        rawUrl.startsWith('tel:')
      ) {
        continue;
      }
      try {
        const resolved = new URL(rawUrl, baseUrl);
        if (resolved.origin === self.location.origin) {
          urls.add(resolved.href);
        }
      } catch {
        // Ignora URL inválido
      }
    }
  } catch {
    // Silencia erros de parsing
  }
  return Array.from(urls);
}

// Instalação: guarda em cache a página principal, manifesto, estilos, scripts e ícones
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      const discoveredAssets = new Set();

      const cacheUrl = async targetUrl => {
        try {
          const response = await fetch(targetUrl, { cache: 'reload' });
          if (response && response.ok) {
            await cache.put(targetUrl, response.clone());
            const contentType = response.headers.get('content-type') || '';
            if (contentType.includes('text/html')) {
              const htmlText = await response.text();
              const extraUrls = extractLocalAssetUrls(htmlText, response.url || self.location.href);
              extraUrls.forEach(u => discoveredAssets.add(u));
            }
          }
        } catch (err) {
          console.warn('[SW] Falha ao pré-carregar recurso:', targetUrl, err);
        }
      };

      await Promise.allSettled(CORE_ASSETS.map(cacheUrl));

      if (discoveredAssets.size > 0) {
        await Promise.allSettled(Array.from(discoveredAssets).map(cacheUrl));
      }
    })
  );
});

// Ativação: remove caches antigas e assume controlo imediato de todas as abas/PWAs
self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(
          keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Helper: procura o HTML principal em cache para fallback de navegação offline
async function getCachedShellResponse(request) {
  const direct = await caches.match(request, { ignoreSearch: true });
  if (direct) return direct;

  const candidates = ['./index.html', '/index.html', './', '/'];
  for (const candidate of candidates) {
    const cached = await caches.match(candidate, { ignoreSearch: true });
    if (cached) return cached;
  }

  return new Response(
    '<!DOCTYPE html><html lang="pt"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Relógio Kongo</title><style>body{background:#050505;color:#D4AF37;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center;padding:24px}</style></head><body><div><h2>Relógio Kongo</h2><p>Abra novamente a aplicação com ligação inicial para concluir a cache offline.</p></div></body></html>',
    {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    }
  );
}

// Fetch: Estratégia Cache First, fallback to Network (sem tela branca offline)
self.addEventListener('fetch', event => {
  const request = event.request;
  if (!request || request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Apenas protocolos HTTP/HTTPS e apenas recursos locais da própria origem
  // Pedidos externos (ex: Firebase) passam direto sem bloquear a cache ou interface offline
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.origin !== self.location.origin) {
    return;
  }

  // 1. Pedidos de Navegação (abertura da app, atalhos ?mode=standby, Safari iOS PWA)
  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(
      (async () => {
        try {
          const cachedDoc = await caches.match(request, { ignoreSearch: true });
          if (cachedDoc) {
            return cachedDoc;
          }

          const shellDoc =
            (await caches.match('./index.html', { ignoreSearch: true })) ||
            (await caches.match('/index.html', { ignoreSearch: true })) ||
            (await caches.match('./', { ignoreSearch: true })) ||
            (await caches.match('/', { ignoreSearch: true }));
          if (shellDoc) {
            return shellDoc;
          }

          const networkResponse = await fetch(request);
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, clone)).catch(() => {});
          }
          return networkResponse;
        } catch {
          return getCachedShellResponse(request);
        }
      })()
    );
    return;
  }

  // 2. Recursos estáticos e módulos (JS, CSS, manifest, ícones, widgets): Cache First, fallback to Network
  event.respondWith(
    (async () => {
      try {
        const cached =
          (await caches.match(request)) ||
          (await caches.match(url.pathname)) ||
          (await caches.match(request, { ignoreSearch: true }));

        if (cached) {
          return cached;
        }

        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, responseToCache)).catch(() => {});
        }
        return networkResponse;
      } catch {
        if (
          request.destination === 'image' ||
          /\.(png|jpg|jpeg|svg|webp|ico)$/i.test(url.pathname)
        ) {
          const fallbackIcon =
            (await caches.match('./icon.png')) ||
            (await caches.match('/icon.png')) ||
            (await caches.match('./icon-192.png'));
          if (fallbackIcon) return fallbackIcon;
        }
        return new Response('Recurso indisponível offline', { status: 503 });
      }
    })()
  );
});

// Ação de clique na Notificação
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if (client.url && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('./index.html');
      }
    })
  );
});
