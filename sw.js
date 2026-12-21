// Версия кэша — увеличивайте при каждом обновлении файлов приложения,
// чтобы пользователи получили свежую версию.
const CACHE_VERSION = 'checklist-cache-v42';

// Основные файлы приложения ("оболочка"), которые должны быть доступны
// сразу после установки — без них приложение не откроется офлайн.
const APP_SHELL = [
  './',
  './index.html',
    './admin.js',
  './auth.js',
  './checklist-cloud.js',
  './cabinet.js',
  './offline/boot.js',
  './offline/offline-checklist-schema.js',
  './offline/offline-checklist-store.js',
  './offline/offline-checklist-instances.js',
  './offline/offline-checklist-runtime.js',
  './offline/offline-vault.js',
  './offline/offline-vault-db.js',
  './offline/offline-vault-crypto.js',
  './offline/offline-vault-session.js',
  './offline/offline-cloud-mapper.js',
  './offline/offline-sync-coordinator.js',
  './offline/offline-sync-runner.js',
  './offline/supabase-cloud-sync.js',
  './offline/supabase-cloud-photos.js',
  './offline/supabase-cloud-backup.js',
  './offline/supabase-cloud-restore.js',
  './offline/supabase-cloud-delete.js',
  './offline/checklist-document-register.js',
  './instruction.html',
  './zona_riska.xlsx',
  './oborudovanie.json',
  './examples.json',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png',
  './img/manufacturer_pcp.jpg',
  './img/manufacturer_nika.jpg'
];

// Библиотеки с внешних CDN, нужные для экспорта в Excel.
// Кэшируются здесь же при установке — если в момент установки есть интернет,
// то Excel-экспорт будет работать и офлайн.
const CDN_LIBS = [
  'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => {
      // Кэшируем оболочку — критично для работы офлайн.
      const shellPromise = cache.addAll(APP_SHELL);
      // ExcelJS нужен для обработки XLSX без интернета. Установка новой
      // офлайн-версии считается готовой только когда библиотека сохранена.
      // При временном сбое CDN допустима ранее сохранённая копия.
      const cdnPromise = Promise.all(CDN_LIBS.map(async (url) => {
        try {
          const resp = await fetch(url, { mode: 'cors' });
          if (!resp || !resp.ok) throw new Error('CDN unavailable');
          await cache.put(url, resp);
        } catch (error) {
          const previous = await caches.match(url);
          if (!previous) throw new Error('Не удалось подготовить ExcelJS для офлайн-работы');
          await cache.put(url, previous);
        }
      }));
      return Promise.all([shellPromise, cdnPromise]);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Только GET-запросы имеет смысл кэшировать.
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const isCdnLib = CDN_LIBS.includes(req.url);
  // Cache-busting parameters must not make previously downloaded files unavailable offline.
  const canonical = new Request(url.origin + url.pathname, { method: 'GET' });
  const isSameOrigin = url.origin === self.location.origin;

  if (!isSameOrigin && !isCdnLib) {
    // Прочие сторонние запросы (если появятся) не трогаем.
    return;
  }

  // Файл «Зона риска» редактируется вручную и должен обновляться сразу:
  // сначала сеть (в обход HTTP-кэша), при отсутствии сети — последняя сохранённая копия.
  if (isSameOrigin && /\/(zona_riska\.xlsx|oborudovanie\.json|examples\.json)$/.test(url.pathname)) {
    // All three files are downloaded at install time. Queries used to bust
    // HTTP cache share one canonical offline copy for the current origin.
    const key = new Request(url.origin + url.pathname);
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      try {
        const response = await fetch(req, { cache: 'no-store' });
        if (!response.ok) throw new Error('Risk resource unavailable');
        // Ensure the cache write survives even if the page closes immediately.
        const storing = cache.put(key, response.clone());
        event.waitUntil(storing.catch(() => {}));
        return response;
      } catch {
        // During updates also accept the previous service worker's good copy
        // rather than return an empty XLSX that cannot be parsed.
        const saved = await cache.match(key) || await caches.match(key);
        return saved || new Response('Offline resource not available', {
          status: 504, statusText: 'Offline'
        });
      }
    })());
    return;
  }

  event.respondWith(
    (isSameOrigin ? caches.match(canonical) : caches.match(req)).then((cached) => {
      if (cached) {
        // Кэш-прежде-всего: моментальный отклик офлайн.
        // Параллельно тихо обновляем кэш из сети, если она есть.
        // cache:'no-cache' — всегда проверять на сервере, а не брать копию из HTTP-кэша
        // (GitHub Pages разрешает кэшировать файлы на 10 минут).
        event.waitUntil(
          fetch(req, { cache: 'no-cache' })
            .then(async (resp) => {
              if (!(resp && resp.ok)) return;
              const cache = await caches.open(CACHE_VERSION);
              let changed = false;
              try {
                // Для главной страницы сравниваем свежую копию с сохранённой: если отличается — сообщаем странице.
                if (/(^|\/)(index\.html)?$/.test(url.pathname)) {
                  const old = await cache.match(canonical);
                  if (old) changed = (await old.clone().text()) !== (await resp.clone().text());
                }
              } catch (e) {}
              await cache.put(isSameOrigin ? canonical : req, resp);
              if (changed) {
                const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
                cs.forEach((c) => c.postMessage({ type: 'update-available' }));
              }
            })
            .catch(() => {})
        );
        return cached;
      }

      // Не в кэше — идём в сеть, и если получилось, сохраняем на будущее.
      return fetch(req)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.put(isSameOrigin ? canonical : req, copy)).catch(() => {}));
          }
          return resp;
        })
        .catch(() => {
          // Сети нет и в кэше нет — для навигации отдаём главную страницу,
          // чтобы приложение хотя бы открылось.
          if (req.mode === 'navigate') {
            return caches.match(new URL('./index.html', self.registration.scope).href);
          }
          return new Response('', { status: 504, statusText: 'Offline' });
        });
    })
  );
});
