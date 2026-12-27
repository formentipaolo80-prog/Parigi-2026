(()=>{
'use strict';
const C=window.ParisCore,D=window.PARIS_OFFLINE,$=id=>document.getElementById(id);
const dbName='parigi-2026-offline-maps-v1',storeName='data';
let db,tiles=new Map(),ways=[],network=null,fix=null,gpsWatch=null,route=null,pick=null,downloadBusy=false,initialized=false,drag=null,focusDay=-1;
const places=new Map(D.places.map(p=>[p.id,p]));
const els={from:$('from'),to:$('to'),map:$('map'),day:$('day')};
const ctx=els.map.getContext('2d');
let W=500,H=400,scale=.043,center=[48.868,2.340];
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(dbName,1);req.onupgradeneeded=()=>req.result.createObjectStore(storeName);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function get(key){return new Promise((resolve,reject)=>{const r=db.transaction(storeName).objectStore(storeName).get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
function set(key,value){return new Promise((resolve,reject)=>{const tx=db.transaction(storeName,'readwrite');tx.objectStore(storeName).put(value,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Salvataggio interrotto'));});}
const tidy=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
function match(value){if(!value)return null;const t=tidy(value);return [...places.values()].find(p=>tidy(p.address)===t||tidy(p.name)===t||tidy(p.address).startsWith(t))||[...places.values()].find(p=>p.kind!=='metro'&&t.includes(tidy(p.name)));}
function assignCoords(saved){if(!saved)return;for(const [id,p] of Object.entries(saved)){if(places.has(id)&&C.inBounds(p)){places.get(id).coord=p;places.get(id).verified=true;}}}
function rebuild(){const unique=new Map();for(const t of tiles.values())for(const w of t)unique.set(w.id,w);ways=[...unique.values()].map(w=>{const box=[Infinity,Infinity,-Infinity,-Infinity];for(const p of w.p){box[0]=Math.min(box[0],p[0]);box[1]=Math.min(box[1],p[1]);box[2]=Math.max(box[2],p[0]);box[3]=Math.max(box[3],p[1]);}return {...w,box};});network=ways.length?C.graph(ways):null;draw();}
function status(message){const n=tiles.size,verified=network&&network.nodes.size>0;
 $('progress').value=n;
 $('prepStatus').className='notice'+(n===C.TILES.length&&verified&&!message?' ok':'');
 $('prepStatus').textContent=message||(n===C.TILES.length&&verified?'✓ Mappa stradale locale pronta: '+network.nodes.size.toLocaleString('it-IT')+' punti di rete. Prova ora in modalità aereo.':n?'Mappe parziali: '+n+'/'+C.TILES.length+' zone. Riprendi il download prima di partire.':'Non ancora scaricata. Per i veri percorsi su strada serve il download una tantum.');
 $('download').disabled=downloadBusy||!initialized||!db;
 $('download').textContent=downloadBusy?'Scaricamento in corso…':n===C.TILES.length?'Rete pedonale già scaricata':n?'⬇ Riprendi download':'⬇ Scarica mappa via Wi-Fi';
 if(n===C.TILES.length)$('download').disabled=true;
 $('connection').textContent=navigator.onLine?'Rete disponibile':'Modalità offline';
}
function option(target,p){const o=document.createElement('option');o.value=p.id;o.textContent=p.name;target.append(o);}
function populate(){for(const e of [els.from,els.to]){if(e===els.from)option(e,{id:'gps',name:'La mia posizione GPS'});else option(e,{id:'picked',name:'Punto scelto sulla mappa'});for(const group of [['Mete del viaggio',['stop','home','station']],['Locali senza glutine',['food']],['Fermate métro',['metro']]]){const g=document.createElement('optgroup');g.label=group[0];for(const p of places.values())if(group[1].includes(p.kind))option(g,p);e.append(g);}}
 els.from.value='home';els.to.value='louvre';
 D.days.forEach((d,i)=>option(els.day,{id:String(i),name:d.name+' · '+d.theme}));
 const params=new URLSearchParams(location.search),to=match(params.get('to')),from=match(params.get('from'));
 if(to)els.to.value=to.id;if(from)els.from.value=from.id;
 if(params.has('to')&&!to)$('poiDetail').textContent='Indirizzo non presente nella lista offline: '+params.get('to');
 if(params.has('day')&&/^\d$/.test(params.get('day'))&&D.days[+params.get('day')])els.day.value=params.get('day');
 if(to){center=to.coord.slice();scale=.23;detail(to);}
 if(params.get('mode')==='transit')setTimeout(()=>$('dayInstructions').scrollIntoView({block:'start'}),150);
}
function coordinate(id){if(id==='gps')return fix?.coord||null;if(id==='picked')return pick;return places.get(id)?.coord||null}
function detail(p){if(!p)return;$('poiDetail').replaceChildren();const strong=document.createElement('strong');strong.textContent=p.name;$('poiDetail').append(strong,document.createTextNode(p.address+(p.verified?' · coordinate aggiornate':' · posizione orientativa')));}
function xy(p){return [W/2+(p[1]-center[1])*73170*scale,H/2-(p[0]-center[0])*111195*scale];}
function point(x,y){return [center[0]-(y-H/2)/(111195*scale),center[1]+(x-W/2)/(73170*scale)];}
function resized(){const rect=els.map.getBoundingClientRect();W=rect.width;H=rect.height;const dpr=Math.min(devicePixelRatio||1,2);els.map.width=Math.round(W*dpr);els.map.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);draw();}
function line(pts,color,width,dash=[]){if(pts.length<2)return;ctx.beginPath();for(let i=0;i<pts.length;i++){const [x,y]=xy(pts[i]);i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);}
function mark(p,color,r,label){const [x,y]=xy(p);if(x<-20||y<-20||x>W+20||y>H+20)return;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();if(label&&label.length){ctx.font='bold 11px system-ui';ctx.textBaseline='middle';ctx.lineWidth=3.5;ctx.strokeStyle='white';ctx.strokeText(label,x+r+4,y);ctx.fillStyle='#29314e';ctx.fillText(label,x+r+4,y);}}
function visible(p){if(p.kind==='food'&&!$('showFood').checked)return false;if(p.kind==='metro'&&!$('showMetro').checked)return false;return true;}
function selected(p){return p.id===els.from.value||p.id===els.to.value;}
function draw(){
 if(!ctx||!W)return;ctx.clearRect(0,0,W,H);ctx.fillStyle='#edf2eb';ctx.fillRect(0,0,W,H);
 const nw=point(0,0),se=point(W,H);
 ctx.strokeStyle='#d5dfd4';ctx.lineWidth=1;const cell=scale>.12?.002:.01;
 for(let lat=Math.ceil(se[0]/cell)*cell;lat<nw[0];lat+=cell){const y=xy([lat,0])[1];ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
 for(let lon=Math.ceil(nw[1]/cell)*cell;lon<se[1];lon+=cell){const x=xy([0,lon])[0];ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
 const vis=ways.filter(w=>w.box[2]>=se[0]&&w.box[0]<=nw[0]&&w.box[3]>=nw[1]&&w.box[1]<=se[1]);
 for(const w of vis)if(w.t.waterway)line(w.p,'#aad8ee',Math.max(3,scale*75));
 const classes=[['footway','path','steps','cycleway','service','corridor','track','crossing'],['residential','living_street','unclassified','pedestrian'],['primary','secondary','tertiary','primary_link','secondary_link','tertiary_link']];
 classes.forEach((types,i)=>{for(const w of vis){if(!types.includes(w.t.highway)||scale<.022&&i===0)continue;line(w.p,i===2?'#e6c998':i===1?'#fffdfa':'#d3d5cb',i===2?Math.max(1.3,scale*7):i===1?Math.max(.7,scale*5):Math.max(.5,scale*2));}});
 if(scale>.38){let occupied=[];for(const w of vis){if(!w.t.name||w.p.length<2)continue;const p=w.p[Math.floor(w.p.length/2)],[x,y]=xy(p);if(x<0||y<0||x>W-50||y>H||occupied.some(q=>Math.abs(q[0]-x)<95&&Math.abs(q[1]-y)<28))continue;occupied.push([x,y]);ctx.font='10px system-ui';ctx.lineWidth=2.5;ctx.strokeStyle='#fff';ctx.strokeText(w.t.name,x,y);ctx.fillStyle='#677174';ctx.fillText(w.t.name,x,y);}}
 if(route?.track?.length){line(route.track,'#fff',8);line(route.track,'#2676ee',5);const from=route.from,to=route.to;if(from)line([from,route.track[0]],'#2676ee',2,[5,6]);if(to)line([route.track.at(-1),to],'#2676ee',2,[5,6]);}
 else if(route?.air){line(route.air,'#929faa',2,[5,6]);}
 let shown=[];for(const p of places.values()){if(!visible(p)||selected(p))continue;const [x,y]=xy(p.coord);const labels=(p.kind==='stop'||p.kind==='home'||p.kind==='station')&&scale>.06&&shown.every(q=>Math.abs(x-q[0])>80||Math.abs(y-q[1])>20);mark(p.coord,p.kind==='metro'?'#8053a0':p.food?'#2b8a6e':p.kind==='home'?'#315ca6':'#e86e89',p.kind==='metro'||p.kind==='food'?3.4:5,labels?p.name:'');if(labels)shown.push([x,y]);}
 const f=coordinate(els.from.value),t=coordinate(els.to.value);if(f&&els.from.value!=='gps')mark(f,'#2b8a6e',8,'Partenza');if(t)mark(t,'#e05a75',8,'Arrivo');
 if(fix){const radius=Math.min(250,fix.accuracy*scale),[x,y]=xy(fix.coord);ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fillStyle='#2676ee22';ctx.fill();mark(fix.coord,'#2676ee',8,'Tu');}
 const distance=scale>.22?100:scale>.07?500:1000,px=distance*scale;ctx.strokeStyle='#475569';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(12,H-15);ctx.lineTo(12+px,H-15);ctx.stroke();ctx.font='11px system-ui';ctx.fillStyle='#475569';ctx.fillText(distance+' m',12,H-21);
 ctx.font='bold 14px system-ui';ctx.fillStyle='#475569';ctx.fillText('↑ N',12,20);
 if(!ways.length){ctx.fillStyle='#fffdfaee';ctx.fillRect(8,27,W-58,30);ctx.fillStyle='#664b14';ctx.font='12px system-ui';ctx.fillText('Solo segnaposto · scarica la rete stradale',15,46);}
}
function fit(pts){if(!pts.length)return;const lat=pts.map(p=>p[0]),lon=pts.map(p=>p[1]),a=Math.min(...lat),b=Math.max(...lat),c=Math.min(...lon),d=Math.max(...lon);center=[(a+b)/2,(c+d)/2];scale=Math.max(.012,Math.min(.6,(W-70)/Math.max(150,(d-c)*73170),(H-75)/Math.max(150,(b-a)*111195)));draw();}
function zoom(k,x=W/2,y=H/2){const p=point(x,y);scale=Math.min(1.8,Math.max(.012,scale*k));const p2=point(x,y);center=[center[0]+p[0]-p2[0],center[1]+p[1]-p2[1]];draw();}
const pointers=new Map();let pinch=null;
els.map.addEventListener('pointerdown',e=>{els.map.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.offsetX,e.offsetY]);if(pointers.size===1){drag={x:e.offsetX,y:e.offsetY,lat:center[0],lon:center[1],moved:false};}else if(pointers.size===2){const [a,b]=[...pointers.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1])};drag=null;}});
els.map.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,[e.offsetX,e.offsetY]);if(pointers.size===2&&pinch){const [a,b]=[...pointers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch.d>3)zoom(d/pinch.d,(a[0]+b[0])/2,(a[1]+b[1])/2);pinch.d=d;return;}if(!drag)return;const dx=e.offsetX-drag.x,dy=e.offsetY-drag.y;if(Math.hypot(dx,dy)>6)drag.moved=true;if(drag.moved){center=[drag.lat+dy/(scale*111195),drag.lon-dx/(scale*73170)];draw();}});
els.map.addEventListener('pointerup',e=>{pointers.delete(e.pointerId);if(drag&&!drag.moved&&!pinch){const p=point(e.offsetX,e.offsetY);if($('tapTarget').checked){pick=p;els.to.value='picked';$('tapTarget').checked=false;clearRoute();$('poiDetail').textContent='Destinazione scelta sulla mappa.';}else{const p1=[...places.values()].filter(visible).map(v=>({v,d:C.meters(v.coord,p)*scale})).sort((a,b)=>a.d-b.d)[0];if(p1&&p1.d<17){els.to.value=p1.v.id;detail(p1.v);clearRoute();}}draw();}drag=null;if(pointers.size===0)pinch=null;});
els.map.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);drag=null;pinch=null;});els.map.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?1.25:.8,e.offsetX,e.offsetY);},{passive:false});
$('zoomIn').onclick=()=>zoom(1.4);$('zoomOut').onclick=()=>zoom(1/1.4);$('fit').onclick=()=>fit([...places.values()].filter(p=>p.kind!=='food'&&p.kind!=='metro').map(p=>p.coord));$('centerGps').onclick=()=>{if(fix){center=fix.coord.slice();scale=Math.max(scale,.23);draw();}};
function clearRoute(){route=null;$('routePanel').replaceChildren();draw();}
function para(parent,txt,cls=''){const p=document.createElement('p');p.textContent=txt;p.className=cls;parent.append(p);return p;}
function routeResult(fitView=true){
 const from=coordinate(els.from.value),to=coordinate(els.to.value),panel=$('routePanel');panel.replaceChildren();
 if(!from||!to){para(panel,'Scegli entrambi i punti. Se parti dal GPS, attendi una posizione valida.','notice');return;}
 if(!C.inBounds(from)||!C.inBounds(to)){para(panel,'Punto fuori dall’area della mappa offline. Seleziona un’altra partenza o destinazione.','notice');return;}
 if(els.from.value===els.to.value){para(panel,'Partenza e destinazione coincidono.');return;}
 if(els.to.value==='arc'){para(panel,'Arco di Trionfo: non attraversare mai la rotonda. Segui i cartelli per il sottopassaggio pedonale Passage du Souvenir.','notice');}
 if(els.from.value==='gps'&&fix.accuracy>100)para(panel,'Precisione GPS ridotta: circa '+Math.round(fix.accuracy)+' m. Attendi una posizione più precisa.','notice');
 if(!network){route={air:[from,to]};para(panel,'Mappa stradale non disponibile. Distanza in linea d’aria: '+(C.meters(from,to)/1000).toFixed(2)+' km. La linea tratteggiata NON indica strade percorribili.','notice');fit([from,to]);return;}
 const r=C.route(network,from,to);if(r.error){route={air:[from,to]};para(panel,r.error+' La linea tratteggiata è solo la direzione in linea d’aria.','notice');fit([from,to]);return;}
 route={...r,from:from.slice(),to:to.slice()};
 const h=document.createElement('h2');h.className='route-title';h.textContent=(r.distance/1000).toFixed(2)+' km · circa '+Math.max(1,Math.ceil(r.distance/70))+' min a piedi';panel.append(h);
 para(panel,'Percorso calcolato sul telefono. Non tiene conto di chiusure, cancelli, cantieri, code o accessibilità. Tratti tratteggiati = collegamento al punto della rete, non indicazioni stradali.','muted');
 if(r.startGap>20||r.endGap>20)para(panel,'Distanza non instradata: partenza '+Math.round(r.startGap)+' m; arrivo '+Math.round(r.endGap)+' m. Controlla gli accessi reali.','notice');
 if(!r.steps.length)para(panel,'Sei vicino alla destinazione. Controlla l’ingresso e il civico.');
 for(let i=0;i<r.steps.length;i++){const s=r.steps[i],div=document.createElement('div');div.className='step';const num=document.createElement('span');num.className='num';num.textContent=String(i+1);const t=document.createElement('strong');t.textContent='Verso '+s.dir+' · '+s.name;const meters=document.createElement('small');meters.textContent=Math.round(s.len)+' m';div.append(num,t,meters);panel.append(div);}
 if(fitView!==false)fit([from,...r.track,to]);else draw();
}
$('saveHome').onclick=async()=>{if(!db||!fix||!C.inBounds(fix.coord)||fix.accuracy>100)return;if(!confirm('Salvare la posizione GPS attuale come alloggio? Rimarrà solo sul dispositivo.'))return;try{const saved=await get('coords')||{};saved.home=fix.coord.slice();await set('coords',saved);assignCoords(saved);detail(places.get('home'));clearRoute();$('gpsStatus').textContent='Posizione alloggio aggiornata e salvata sul dispositivo.';}catch(e){$('gpsStatus').textContent='Impossibile salvare la posizione.';}};
function locate(){if(gpsWatch!==null){navigator.geolocation.clearWatch(gpsWatch);gpsWatch=null;$('gps').textContent='◎ Usa il mio GPS';$('gpsStatus').textContent='Aggiornamento GPS sospeso.';$('saveHome').disabled=true;return;}if(!navigator.geolocation){$('gpsStatus').textContent='GPS non disponibile in questo browser.';return;}
 $('gpsStatus').textContent='Attendo la posizione: abilita la localizzazione del telefono e consenti l’accesso.';els.from.value='gps';clearRoute();
 gpsWatch=navigator.geolocation.watchPosition(pos=>{const first=!fix;fix={coord:[pos.coords.latitude,pos.coords.longitude],accuracy:pos.coords.accuracy};$('gpsStatus').textContent='GPS attivo · precisione circa '+Math.round(fix.accuracy)+' m'+(C.inBounds(fix.coord)?'':' · fuori dall’area di Parigi');$('centerGps').disabled=false;$('saveHome').disabled=!C.inBounds(fix.coord)||fix.accuracy>100||!db;if(first){center=fix.coord.slice();scale=.23;}if(route?.from&&els.from.value==='gps'&&fix.accuracy<100&&C.meters(route.from,fix.coord)>50)routeResult(false);else draw();},err=>{$('gpsStatus').textContent=err.code===1?'Permesso GPS negato. Consenti la posizione nelle impostazioni del browser.':'GPS non ancora disponibile; cerca il cielo aperto e attendi.';},{enableHighAccuracy:true,maximumAge:5000,timeout:25000});$('gps').textContent='■ Ferma GPS';}
$('gps').onclick=locate;$('walk').onclick=routeResult;$('home').onclick=()=>{els.to.value='home';detail(places.get('home'));if(fix)els.from.value='gps';else if(els.from.value==='home'){if(gpsWatch===null)locate();return;}clearRoute();if(coordinate(els.from.value))routeResult();};
for(const e of [els.from,els.to])e.onchange=()=>{clearRoute();if(e===els.to){const p=places.get(e.value);if(p){detail(p);center=p.coord.slice();scale=Math.max(scale,.17);draw();}}};
$('showFood').onchange=draw;$('showMetro').onchange=draw;
function renderDay(){const d=D.days[+els.day.value]||D.days[0];focusDay=+els.day.value;const info=$('dayInstructions'),list=$('dayStops');info.replaceChildren();list.replaceChildren();para(info,'🚇 Andata: '+d.start);para(info,'🏠 Rientro: '+d.end);para(info,'Controlla eventuali deviazioni prima di uscire se hai connessione.','muted');if(focusDay===4){para(info,'La Défense è fuori dalle piastrelle della mappa dinamica del centro città. Usa i percorsi preinstallati (mappe pedonali del parvis, RER A e indicazioni per il centro commerciale) per il 30 dicembre.','muted');const a=document.createElement('a');a.href='percorsi.html?day=4';a.textContent='Apri percorsi del 30 dicembre';info.append(a);}
 d.stops.forEach((s,i)=>{const p=places.get(s.id),b=document.createElement('button');b.textContent=(s.time?s.time+' · ':'')+p.name;b.addEventListener('click',()=>{els.from.value=i?d.stops[i-1].id:'home';if(fix)els.from.value='gps';els.to.value=p.id;detail(p);clearRoute();fit([p.coord,coordinate(els.from.value)||p.coord]);$('walk').scrollIntoView({block:'center'});});list.append(b);para(list,s.move,'muted');});}
els.day.onchange=renderDay;
async function fetchJSON(url,timeout){const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),timeout);try{const res=await fetch(url,{signal:ac.signal,cache:'no-store',credentials:'omit'});if(!res.ok)throw Error('HTTP '+res.status);return await res.json();}finally{clearTimeout(timer);}}
async function downloadTile(box){const bbox=box.join(','),q='[out:json][timeout:90];(way["highway"~"^(primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|service|footway|path|steps|cycleway|track|corridor|primary_link|secondary_link|tertiary_link|crossing)$"]('+bbox+');way["waterway"="river"]('+bbox+'););out geom;';
 const endpoints=['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter'];let error;for(const base of endpoints){try{return C.normalize(await fetchJSON(base+'?data='+encodeURIComponent(q),115000));}catch(e){error=e;}}throw error||Error('Download non riuscito');}
async function download(){
 if(downloadBusy||!db)return;if(!navigator.onLine){status('Connessione assente: collega il Wi-Fi per scaricare le mappe.');return;}
 downloadBusy=true;status('Preparazione del download…');try{
 if(navigator.storage?.persist){try{await navigator.storage.persist();}catch(e){}}
 for(let i=0;i<C.TILES.length;i++){if(tiles.has(i))continue;status('Scaricamento zona '+(i+1)+'/'+C.TILES.length+' · resta su questa schermata.');const data=await downloadTile(C.TILES[i]);await set('tile'+i,data);tiles.set(i,data);$('progress').value=tiles.size;}
 rebuild();
 // Geocodifica dei civici con il servizio pubblico IGN; mai inviata la posizione GPS.
 status('Rete stradale scaricata. Verifica delle coordinate degli indirizzi…');
 let saved=await get('coords')||{};for(const p of places.values()){if(p.kind==='metro'||saved[p.id]||['home','arc','louvre','boat','eiffel','trocadero','tertre','sacre','train'].includes(p.id))continue;try{const address=p.address.replace(/,?\s*France$/i,'');const r=await fetchJSON('https://data.geopf.fr/geocodage/search?q='+encodeURIComponent(address)+'&limit=1',4500);const hit=r.features?.[0];if(hit?.properties?.type==='housenumber'&&hit.properties.score>=.7){const c=[hit.geometry.coordinates[1],hit.geometry.coordinates[0]];if(C.inBounds(c)&&C.meters(c,p.coord)<900)saved[p.id]=c;}}catch(e){/* non blocca la mappa */}if(!navigator.onLine)break;}
 await set('coords',saved);assignCoords(saved);draw();if(navigator.storage?.estimate){const est=await navigator.storage.estimate();if(est.quota&&est.usage/est.quota>.9)para($('prepStatus'),'Spazio di archiviazione quasi esaurito.');}
 }catch(e){rebuild();status('Download interrotto ('+e.message+'). '+tiles.size+'/'+C.TILES.length+' zone già conservate. Riprova via Wi-Fi; non vengono riscaricate quelle complete.');downloadBusy=false;$('download').disabled=false;return;}
 downloadBusy=false;status(); }
$('download').onclick=download;
$('verify').onclick=async()=>{let cacheOK=false;try{const reg=await navigator.serviceWorker.getRegistration();const names=await caches.keys();const appNames=names.filter(k=>k.startsWith(location.pathname.includes('/nuova/')?'parigi-2026-nuova-v24-pasti-tappe-2612':'parigi-famiglia-2026-v24-pasti-tappe-2612'));if(reg?.active&&navigator.serviceWorker.controller&&appNames.length){const cache=await caches.open(appNames[0]);cacheOK=(await Promise.all(['./index.html','./mappe.html','./offline-data.js','./offline-core.js','./offline-ui.js','./trasporti.html'].map(p=>cache.match(new URL(p,location.href).href)))).every(Boolean);}}catch(e){}const mapOK=tiles.size===C.TILES.length&&network?.nodes.size>0;status((cacheOK?'✓ Guida e mappa salvate nell’app. ':'⚠ Cache app non ancora pronta: riapri la guida con il Wi-Fi. ')+(mapOK?'✓ Rete stradale completa. ':'⚠ Rete stradale incompleta. ')+'Prova reale: attiva modalità aereo, chiudi e riapri l’app e calcola un percorso.');};
for(const event of ['online','offline'])window.addEventListener(event,()=>status());
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
populate();renderDay();resized();if(window.ResizeObserver)new ResizeObserver(resized).observe(els.map);else window.addEventListener('resize',resized);
(async()=>{try{db=await openDB();for(let i=0;i<C.TILES.length;i++){const t=await get('tile'+i);if(Array.isArray(t)&&t.length)tiles.set(i,t);}assignCoords(await get('coords'));rebuild();initialized=true;status();const params=new URLSearchParams(location.search);if(params.has('from')&&params.get('mode')!=='transit')routeResult();}catch(e){initialized=true;status('Archiviazione offline non disponibile su questo browser. Apri la guida in Chrome/Safari con spazio disponibile.');}})();
})();
