// Client space is network-only. Never cache project data, sessions, previews, or files.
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
self.addEventListener('install',event=>{self.skipWaiting();event.waitUntil(primeErthdotFonts());});
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 if(isErthdotFont(event.request)){event.respondWith(erthdotFont(event.request));return;}
 const url=new URL(event.request.url);
 if(event.request.mode!=='navigate'||url.origin!==self.location.origin||url.pathname!=='/client-preview.html')return;
 event.respondWith(fetch(event.request,{cache:'no-store'}).catch(()=>new Response('<!doctype html><meta name="viewport" content="width=device-width"><title>Erthdot Client Space</title><style>@font-face{font-family:Erthdot Montserrat;src:url(/billing-montserrat-regular.ttf) format("truetype");font-weight:400;font-display:block}@font-face{font-family:Erthdot Montserrat;src:url(/billing-montserrat-bold.ttf) format("truetype");font-weight:700;font-display:block}body{font:16px/1.5 Erthdot Montserrat,Montserrat,sans-serif;background:#101b15;color:white;padding:32px}</style><body><h1>Client Space is offline</h1><p>Reconnect to the internet and reopen your project. Private files are never available offline.</p><a style="color:#a8dfb9" href="/client-preview.html">Try again</a></body>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});

// No data from the push body is rendered or used as a URL.
self.addEventListener('push', event => {
 event.waitUntil(self.registration.showNotification('Erthdot Client Space', {
   body:'Open Client Space to view an update.',
   tag:'erthdot-client-update'
 }));
});
self.addEventListener('notificationclick', event => {
 event.notification.close();
 event.waitUntil((async()=>{
  const path='/client-preview.html';
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const existing=windows.find(w=>{const url=new URL(w.url);return url.origin===self.location.origin&&url.pathname===path;});
  if(existing) return existing.focus();
  return self.clients.openWindow(path);
 })());
});
