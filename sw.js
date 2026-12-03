// Do luong mat bang. Doi BAN khi sua app de may nhan ban moi. O noc nha (n/*.bin) giu rieng, khong xoa khi doi BAN.
var BAN = 'mb-20261203-6', NOC = 'mb-noc-1';
var FILE = ['./', 'index.html', 'app.js', 'hc.json', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css', 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(BAN).then(function (c) { return c.addAll(FILE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== BAN && k !== NOC; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  var cuaMinh = u.origin === self.location.origin, cdn = u.hostname === 'cdnjs.cloudflare.com';
  if (!cuaMinh && !cdn) return;   // gach ban do: de trinh duyet tu lo
  if (cuaMinh && /\/n\/\d+_\d+\.bin$/.test(u.pathname)) {   // o noc nha: lay trong may truoc, chua co thi tai roi giu
    e.respondWith(caches.open(NOC).then(function (c) { return c.match(e.request).then(function (cu) { return cu || fetch(e.request).then(function (r) { if (r && r.ok) c.put(e.request, r.clone()); return r; }); }); }));
    return;
  }
  // con lai: co mang thi lay ban moi (du lieu shop cap nhat hang thang), mat mang thi dung ban trong may
  //   mang CHAM (4G yeu) qua 3,5 giay ma trong may da co ban cu -> dung ban cu ngay, ban moi van tai tiep o nen cho lan mo sau (khong de man hinh trang)
  e.respondWith(caches.open(BAN).then(function (c) {
    var cu = c.match(e.request, { ignoreSearch: true });
    var mang = fetch(e.request).then(function (r) { if (r && r.ok) c.put(e.request, r.clone()); return r; });
    var het = new Promise(function (xong) { setTimeout(xong, 3500); }).then(function () { return cu; }).then(function (x) { return x || mang; });
    return Promise.race([mang.catch(function () { return cu; }), het]);
  }));
});
