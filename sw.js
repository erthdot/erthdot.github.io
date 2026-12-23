// Minimal service worker — its only job is to exist, so Chrome/Android
// treats client-preview.html and the Creator Dashboard as installable apps.
// It does a basic network-first pass-through (no offline caching of
// client data, since projects change and must always show live status).

// Cache only the two public, immutable Montserrat assets. Never cache project,
// account, login, preview, or other private content.
const ERTHDOT_FONT_CACHE='erthdot-public-fonts-v1';
const ERTHDOT_FONTS=['/billing-montserrat-regular.ttf','/billing-montserrat-bold.ttf'];
async function primeErthdotFonts(){
  try {
    const cache=await caches.open(ERTHDOT_FONT_CACHE);
    await Promise.allSettled(ERTHDOT_FONTS.map(path=>cache.add(new Request(new URL(path,self.location.origin),{credentials:'omit'}))));
  } catch {}
}
function isErthdotFont(request){
  const url=new URL(request.url);
  return request.method==='GET'&&url.origin===self.location.origin&&!url.search&&ERTHDOT_FONTS.includes(url.pathname);
}
async function erthdotFont(request){
  const publicRequest=new Request(request.url,{credentials:'omit'});
  let cache;
  try {
    cache=await caches.open(ERTHDOT_FONT_CACHE);
    const cached=await cache.match(publicRequest);
    if(cached)return cached;
  } catch {}
  const response=await fetch(publicRequest);
  if(cache&&response.ok&&response.type!=='opaque'){
    try{await cache.put(publicRequest,response.clone())}catch{}
  }
  return response;
}
self.addEventListener("install", (event) => {
  event.waitUntil(primeErthdotFonts());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if(isErthdotFont(event.request)){event.respondWith(erthdotFont(event.request));return;}
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});

// A wake-up contains no client information. Details stay in the private board.
self.addEventListener('push',event=>{
  event.waitUntil(self.registration.showNotification('Erthdot · CareAnne',{
    body:'Your shared checklist changed. Tap to view the latest activity.',
    icon:'/apple-touch-icon.png',data:{project:'careanne'}
  }))
})
self.addEventListener('notificationclick',event=>{
  if(event.notification.data?.project!=='careanne')return
  event.notification.close()
  event.waitUntil(self.clients.openWindow('/careanne#activity'))
})
