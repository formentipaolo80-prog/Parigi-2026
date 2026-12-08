const CACHE='parigi-famiglia-2026-v15-foto-reset';
const PHOTO_CACHE='parigi-2026-foto-v15';
const FILES=['./','./index.html','./trasporti.html','./manifest.webmanifest','./icona.svg','./icona-192.png','./icona-512.png','./Caccia_al_tesoro_stampabile.pdf','./aggiorna.html'];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>((k.startsWith('parigi-famiglia-2026')&&k!==CACHE)||(k.startsWith('parigi-2026-foto-')&&k!==PHOTO_CACHE))).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url);
 if(url.origin!==self.location.origin){
  if(url.hostname==='commons.wikimedia.org'&&url.pathname.startsWith('/wiki/Special:FilePath/')){
   event.respondWith(caches.open(PHOTO_CACHE).then(async cache=>{
    const old=await cache.match(event.request);if(old)return old;
    try{const response=await fetch(event.request);if(response.ok||response.type==='opaque'){cache.put(event.request,response.clone()).catch(()=>{});}return response;}catch(err){return Response.error();}
   }));
  }
  return;
 }
 event.respondWith(fetch(event.request,{cache:'no-store'}).then(response=>{
  if(response.ok){const copy=response.clone();caches.open(CACHE).then(c=>c.put(event.request,copy)).catch(()=>{});}
  return response;
 }).catch(()=>caches.match(event.request).then(c=>c||caches.match('./index.html'))));
});