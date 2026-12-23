// Client space is network-only. Never cache project data, sessions, previews, or files.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.mode!=='navigate'||url.origin!==self.location.origin||url.pathname!=='/client-preview.html')return;
 event.respondWith(fetch(event.request,{cache:'no-store'}).catch(()=>new Response('<!doctype html><meta name="viewport" content="width=device-width"><title>Erthdot Client Space</title><body style="background:#101b15;color:white;font:16px system-ui;padding:32px"><h1>Client Space is offline</h1><p>Reconnect to the internet and reopen your project. Private files are never available offline.</p><a style="color:#a8dfb9" href="/client-preview.html">Try again</a></body>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
