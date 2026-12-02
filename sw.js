const CACHE = 'timelog-v15';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(function (resp) {
      var copy = resp.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return resp;
    }).catch(function () {
      return caches.match(e.request).then(function (hit) {
        return hit || caches.match('./index.html');
      });
    })
  );
});

// ---------- 每日提醒 ----------
self.addEventListener('periodicsync', function (e) {
  if (e.tag !== 'timelog-daily') return;
  e.waitUntil((async function () {
    try {
      var c = await caches.open('tlog-cfg');
      var r = await c.match('./cfg.json');
      if (!r) return;
      var cfg = await r.json();
      if (!cfg || !cfg.on) return;
      var now = new Date();
      var today = now.getFullYear() + '-' +
        String(now.getMonth() + 1).padStart(2, '0') + '-' +
        String(now.getDate()).padStart(2, '0');
      if (cfg.last === today) return;
      var p = (cfg.hhmm || '22:00').split(':');
      var target = (+p[0]) * 60 + (+p[1]);
      if (now.getHours() * 60 + now.getMinutes() < target) return;
      await self.registration.showNotification('该补记了', {
        body: '花 30 秒把今天的时间补一下',
        icon: './icon-192.png',
        badge: './icon-192.png',
        tag: 'timelog-daily',
        renotify: true
      });
      cfg.last = today;
      await c.put('./cfg.json', new Response(JSON.stringify(cfg), {
        headers: { 'Content-Type': 'application/json' }
      }));
    } catch (err) {}
  })());
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if ('focus' in list[i]) return list[i].focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});
