const CACHE='parigi-famiglia-2026-v20-percorsi-online-offline';
const PHOTO_CACHE='parigi-2026-foto-v15';
const FILES=['./','./index.html','./trasporti.html','./manifest.webmanifest','./icona.svg','./icona-192.png','./icona-512.png','./Caccia_al_tesoro_stampabile.pdf','./aggiorna.html','./mappe.html','./offline-data.js','./offline-core.js','./offline-ui.js','./percorsi.html','./percorsi-data.js','./percorsi-map-1.js','./percorsi-map-2.js','./percorsi-ui.js'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('parigi-famiglia-2026')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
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
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const known=FILES.some(f=>new URL(f,self.registration.scope).pathname===url.pathname);
  const cached=known?await cache.match(event.request,{ignoreSearch:true}):null;
  if(cached){if(event.request.mode==='navigate'&&url.pathname.endsWith('/aggiorna.html')&&self.navigator.onLine){try{return await fetch(event.request,{cache:'no-store'});}catch(e){}}return cached;}
  try {return await fetch(event.request);} catch(err){
    if(event.request.mode==='navigate')return await cache.match('./index.html')||Response.error();
    return Response.error();
  }
 })());
});
