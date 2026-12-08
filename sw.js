const CACHE='parigi-famiglia-2026-navigazione-v13';
const FILES=['./','./index.html','./trasporti.html','./manifest.webmanifest','./icona.svg','./icona-192.png','./icona-512.png','./Caccia_al_tesoro_stampabile.pdf','./aggiorna.html'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('parigi-famiglia-2026')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
 event.respondWith(fetch(event.request,{cache:'no-store'}).then(response=>{
  if(response.ok){const responseCopy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,responseCopy)).catch(()=>{});}
  return response;
 }).catch(()=>caches.match(event.request).then(cached=>cached||caches.match('./index.html'))));
});