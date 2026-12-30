'use strict';
(()=>{
const D=window.PARIS_ROUTES, roads=window.PARIS_ROADS, $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), get=id=>D.places[id], nm=id=>get(id)?.name||id;
let q=new URLSearchParams(location.search), day=Math.max(0,Math.min(4,Number(q.get('day'))||0)), stage=q.has('stage')?Number(q.get('stage')):0, watchers=[],mapSerial=0;
const colors={'RER A':'#e4222b','1':'#d6a900','4':'#a71e8e','8':'#b37bac','9':'#8c8a05','12':'#008859','14':'#663799'};
const dist=x=>x>=1000?(x/1000).toLocaleString('it-IT',{maximumFractionDigits:2})+' km':x+' m',mins=x=>Math.max(1,Math.round(x/60))+' min';
const walk=(a,b)=>D.routes[a+'~'+b];
const legsFor=s=>s.metro||[{walk:[s.from,s.to]}];
const onlineRoute=(from,to,mode)=>'https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',origin:(get(from).address||nm(from)).split(' · ')[0],destination:(get(to).address||nm(to)).split(' · ')[0],travelmode:mode}).toString();
const onlineLink=(from,to,mode,label)=>'<a class="online-route" href="'+esc(onlineRoute(from,to,mode))+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>';
const timeFor=s=>s.time|| (s.to==='home'&&day<4&&s.from!=='train'?'Rientro all’alloggio':D.days[day].stops.find(x=>x.id===s.to)?.time||'Rientro');
function detail(s,i){
 const legs=legsFor(s), target=get(s.to), hasMetro=legs.some(x=>x.line), time=timeFor(s);
 let html='<div class="meta"><b>Destinazione:</b> '+esc(target.address||target.name)+(time?' · '+esc(time):'')+'</div><div class="route-options"><span class="offline-label">🗺️ Percorso offline qui sotto</span>'+onlineLink(s.from,s.to,hasMetro?'transit':'walking','🌐 Apri percorso online (Google Maps) ↗')+'</div>';
 for(const [li,l] of legs.entries()){
  if(l.walk){const [a,b]=l.walk, r=walk(a,b), id='m'+(mapSerial++);
   if(!r)continue;
   html+='<div class="leg"><div class="leg-title"><span>🚶 '+esc(nm(a))+' → '+esc(nm(b))+'</span><span>'+dist(r.meters)+' · ≈ '+mins(r.seconds)+'</span></div><div class="mapwrap"><canvas id="'+id+'" data-route="'+esc(a+'~'+b)+'" aria-label="Mappa del percorso pedonale"></canvas><div class="tools"><button data-map="'+id+'" data-op="in" aria-label="Ingrandisci">+</button><button data-map="'+id+'" data-op="out" aria-label="Riduci">−</button><button data-map="'+id+'" data-op="fit" aria-label="Mostra intero tragitto">⌖</button></div></div><div class="maplegend"><span><i class="legendpin">A</i> Partenza</span><span><i class="legendpin end">B</i> Arrivo</span><span><i class="legendline"></i> Percorso</span></div><div class="gpsbar"><button data-map="'+id+'" data-op="gps">📍 Mostra dove sono</button><span id="'+id+'gps">GPS facoltativo</span></div>'+(l.note?'<div class="note">'+esc(l.note)+'</div>':'')+(hasMetro?'<div class="segment-link">'+onlineLink(a,b,'walking','🌐 Apri questa tratta a piedi online ↗')+'</div>':'')+'<details class="directions" open><summary>Indicazioni passo per passo</summary><ol>'+r.instructions.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol></details></div>';
  } else if(l.line){html+='<div class="leg"><div class="leg-title"><span>🚇 '+esc(l.line.startsWith('RER')?l.line:'Metro '+l.line)+'</span><span>'+((li>0&&legs[li-1].line)?'Cambio linea':'Salire sul mezzo')+'</span></div><div class="metro"><div class="line" style="background:'+ (colors[l.line]||'#315bb7')+'">'+esc(l.line)+'</div><div><p><b>Partenza:</b> '+esc(nm(l.from))+'</p><p><b>Direzione:</b> '+esc(l.direction)+'</p><p><b>Scendere a:</b> '+esc(nm(l.to))+'</p></div></div></div>'}
  else html+='<div class="leg note"><p>'+esc(l.note)+'</p></div>';
 }
 if(hasMetro)html+='<p class="hint">Controlla i cartelli della linea e del capolinea in stazione. Mappe pedonali e indicazioni testuali sono salvate quando disponibili; per i passaggi in stazione seguite i cartelli.</p>';
 html+='<div class="stage-actions">'+(i>0?'<button data-stage="'+(i-1)+'">← Precedente</button>':'')+(i<D.spec[day].length-1?'<button class="next" data-stage="'+(i+1)+'">Successivo →</button>':'')+'</div>';return html;
}
function render(scroll=false){
 watchers.forEach(w=>{try{navigator.geolocation.clearWatch(w)}catch(e){}});watchers=[];mapSerial=0;
 $('#days').innerHTML=D.days.map((d,i)=>'<button data-day="'+i+'" class="'+(i===day?'active':'')+'" aria-pressed="'+(i===day)+'">'+(26+i)+' dic<span>'+esc(d.name.split(' ')[0])+'</span></button>').join('');
 const arr=D.spec[day];stage=Math.max(-1,Math.min(arr.length-1,Number.isInteger(stage)?stage:0));
 $('#dayTitle').innerHTML='<h2>'+esc(D.days[day].name)+' · '+esc(D.days[day].theme)+'</h2><p>'+arr.length+' tragitti già salvati · scegli quello che devi fare ora</p>';
 $('#stages').innerHTML=arr.map((s,i)=>{const ls=legsFor(s), ws=ls.filter(l=>l.walk).map(l=>walk(...l.walk)).filter(Boolean), m=ls.filter(l=>l.line);const desc=m.length?m.map(l=>l.line.startsWith('RER')?l.line:'Metro '+l.line).join(' → ')+' + a piedi':ws.length?dist(ws.reduce((a,r)=>a+r.meters,0))+' · ≈ '+mins(ws.reduce((a,r)=>a+r.seconds,0))+' a piedi':'A piedi · indicazioni salvate';
 return '<article class="stage" id="stage-'+i+'"><button class="stage-head" data-stage="'+i+'" aria-expanded="'+(i===stage)+'"><span class="num">'+(i+1)+'</span><span class="stage-name"><strong>'+esc(nm(s.from))+' → '+esc(nm(s.to))+'</strong><small>'+esc(desc)+'</small></span><span class="chev">'+(i===stage?'⌃':'⌄')+'</span></button>'+(i===stage?'<div class="body">'+detail(s,i)+'</div>':'')+'</article>'}).join('');
 document.querySelectorAll('canvas[data-route]').forEach(initMap);
 if(scroll&&stage>=0)requestAnimationFrame(()=>$('#stage-'+stage)?.scrollIntoView({behavior:'smooth',block:'start'}));
}
function select(d,s,scroll=true){day=d;stage=s;const url=new URL(location.href);url.searchParams.set('day',day);url.searchParams.set('stage',stage);history.replaceState(null,'',url);render(scroll)}
$('#days').addEventListener('click',e=>{let b=e.target.closest('[data-day]');if(b)select(+b.dataset.day,0,false)});
$('#stages').addEventListener('click',e=>{let b=e.target.closest('button[data-stage]');if(b){const i=+b.dataset.stage;select(day,b.classList.contains('stage-head')&&stage===i?-1:i)}});
const cos=Math.cos(48.86*Math.PI/180), metersPer=1.1119;
function initMap(c){
 const key=c.dataset.route,r=D.routes[key],a=r.coords,ctx=c.getContext('2d'),pts=[];for(let i=0;i<a.length;i+=2)pts.push([a[i]*cos,a[i+1]]);
 let minX=Math.min(...pts.map(p=>p[0])),maxX=Math.max(...pts.map(p=>p[0])),minY=Math.min(...pts.map(p=>p[1])),maxY=Math.max(...pts.map(p=>p[1]));
 let cx=(minX+maxX)/2,cy=(minY+maxY)/2,base=1,zoom=1,W=0,H=0,gps=null,watch=null,pointers=new Map(),gesture=null;
 function fit(){cx=(minX+maxX)/2;cy=(minY+maxY)/2;zoom=1;draw()}
 function draw(){if(!c.isConnected)return;const rect=c.getBoundingClientRect();W=rect.width;H=rect.height;if(W<1||H<1)return;const dpr=Math.min(devicePixelRatio||1,2);c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
 base=Math.min((W-94)/Math.max(maxX-minX,130),(H-96)/Math.max(maxY-minY,130));let scale=base*zoom;
 const xy=(x,y)=>[(x*cos-cx)*scale+W/2,(cy-y)*scale+H/2];
 const path=(p,offset=0)=>{ctx.beginPath();for(let i=offset;i<p.length;i+=2){let [x,y]=xy(p[i],p[i+1]);if(i===offset)ctx.moveTo(x,y);else ctx.lineTo(x,y)}};
 const inside=(p,offset=0)=>{let l=Infinity,b=Infinity,h=-Infinity,t=-Infinity;for(let i=offset;i<p.length;i+=2){const [x,y]=xy(p[i],p[i+1]);l=Math.min(l,x);h=Math.max(h,x);b=Math.min(b,y);t=Math.max(t,y)}return l<W+35&&h>-35&&b<H+35&&t>-35};
 ctx.fillStyle='#eeeae1';ctx.fillRect(0,0,W,H);
 for(const p of D.waters){if(!inside(p))continue;path(p);ctx.closePath();ctx.fillStyle='#adcedd';ctx.fill();ctx.strokeStyle='#8eb6cb';ctx.lineWidth=1;ctx.stroke()}
 ctx.lineCap='round';ctx.lineJoin='round';const visible=roads.filter(p=>inside(p,1));
 for(const p of visible){path(p,1);ctx.strokeStyle='#d5cec2';ctx.lineWidth=Math.max(2.6,Math.min(8,scale*8));ctx.stroke()}
 for(const p of visible){path(p,1);ctx.strokeStyle='#fffef9';ctx.lineWidth=Math.max(1.5,Math.min(6,scale*5.7));ctx.stroke()}
 path(a);ctx.strokeStyle='#fff';ctx.lineWidth=8.5;ctx.stroke();ctx.strokeStyle='#315db6';ctx.lineWidth=5.5;ctx.stroke();
 const placed=[],used=new Set();ctx.font='10px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 const roadLabels=visible.map(p=>{let n=0,xx=0,yy=0;for(let i=1;i<p.length-2;i+=2){const len=Math.hypot((p[i+2]-p[i])*cos,p[i+3]-p[i+1]);if(len>n){n=len;xx=(p[i]+p[i+2])/2;yy=(p[i+1]+p[i+3])/2}}return {p,n,x:xx,y:yy}}).sort((a,b)=>b.n-a.n);
 for(const v of roadLabels){const name=D.names[v.p[0]];if(!name||used.has(name)||v.n*scale<24)continue;let [x,y]=xy(v.x,v.y);const short=name.replace(/^Boulevard /,'Bd ').replace(/^Avenue /,'Av. ').replace(/^Place /,'Pl. ').replace(/^Passage /,'Pass. '),w=ctx.measureText(short).width+8;if(x-w/2<5||x+w/2>W-45||y<12||y>H-25||placed.some(p=>Math.abs(p.x-x)<(p.w+w)/2&&Math.abs(p.y-y)<17))continue;placed.push({x,y,w});used.add(name);ctx.lineWidth=3;ctx.strokeStyle='#f6f4ee';ctx.strokeText(short,x,y);ctx.fillStyle='#62605a';ctx.fillText(short,x,y);if(placed.length>28)break}
 function pin(x,y,letter,color){ctx.beginPath();ctx.arc(x,y,13,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.stroke();ctx.font='bold 13px system-ui';ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(letter,x,y+.5)}
 pin(...xy(a[0],a[1]),'A','#2f855a');pin(...xy(a[a.length-2],a[a.length-1]),'B','#df526c');
 if(gps){const [x,y]=xy(gps.x,gps.y);if(x>=0&&x<=W&&y>=0&&y<=H){ctx.beginPath();ctx.arc(x,y,Math.max(8,Math.min(60,gps.acc/metersPer*scale)),0,2*Math.PI);ctx.fillStyle='#3678e52b';ctx.fill();ctx.beginPath();ctx.arc(x,y,6,0,2*Math.PI);ctx.fillStyle='#1674de';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.stroke()}}
 const meterChoices=[25,50,100,200,500,1000,2000],meter=meterChoices.reduce((best,n)=>Math.abs(n/metersPer*scale-65)<Math.abs(best/metersPer*scale-65)?n:best,25),px=meter/metersPer*scale;ctx.strokeStyle='#435364';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(12,H-17);ctx.lineTo(12+px,H-17);ctx.stroke();ctx.fillStyle='#435364';ctx.font='10px system-ui';ctx.textAlign='left';ctx.fillText(meter>=1000?meter/1000+' km':meter+' m',12,H-25);ctx.fillText('N ↑',12,12);
 }
 const per=(op)=>{if(op==='fit'){fit();return}if(op==='in'||op==='out'){zoom=Math.max(.65,Math.min(7,zoom*(op==='in'?1.5:1/1.5)));draw();return}if(op==='gps'){let g=$('#'+c.id+'gps');if(!navigator.geolocation){g.textContent='GPS non disponibile';return}if(watch!==null){navigator.geolocation.clearWatch(watch);watch=null;gps=null;g.textContent='GPS disattivato';draw();return}g.textContent='Cerco la posizione…';watch=navigator.geolocation.watchPosition(pos=>{let {latitude,longitude,accuracy}=pos.coords;gps={x:(longitude-2.25)*100000,y:(latitude-48.82)*100000,acc:accuracy};let off=gps.x*cos<minX-200||gps.x*cos>maxX+200||gps.y<minY-200||gps.y>maxY+200;g.textContent=off?'Posizione fuori dalla zona del percorso':'Posizione GPS (blu) · ± '+Math.round(accuracy)+' m';draw()},()=>{g.textContent='Posizione non disponibile. Segui la mappa.';if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null},{enableHighAccuracy:true,maximumAge:5000,timeout:15000});watchers.push(watch)}};
 document.querySelectorAll('[data-map="'+c.id+'"]').forEach(b=>b.onclick=()=>per(b.dataset.op));
 function state(){let p=[...pointers.values()];return p.length===1?{x:p[0].x,y:p[0].y,n:1}:p.length>=2?{x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2,d:Math.max(1,Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)),n:2}:null}
 c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});gesture=state()});
 c.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const n=state();if(gesture&&n&&n.n===gesture.n){cx-=(n.x-gesture.x)/(base*zoom);cy+=(n.y-gesture.y)/(base*zoom);if(n.n===2)zoom=Math.max(.65,Math.min(7,zoom*n.d/gesture.d));draw()}gesture=n});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(ev,e=>{pointers.delete(e.pointerId);gesture=state()});
 const ro=new ResizeObserver(()=>{if(c.isConnected)draw();else ro.disconnect()});ro.observe(c);draw();
}
async function status(){let p=$('#status'),s=p.querySelector('span');try{if(!('serviceWorker'in navigator)||!('caches'in window))throw Error();let names=await caches.keys(), scope=new URL('./',location.href);let name=names.find(n=>n.includes('v29-quartiere-latino-3012')&&(scope.pathname.endsWith('/nuova/')?n.startsWith('parigi-2026-nuova'):n.startsWith('parigi-famiglia-2026')));if(name){let cache=await caches.open(name), files=['index.html','percorsi.html','percorsi-data.js','percorsi-map-1.js','percorsi-map-2.js','percorsi-ui.js'];let ok=(await Promise.all(files.map(f=>cache.match(new URL(f,scope).href)))).every(Boolean);if(ok){p.classList.remove('warn');p.classList.add('ready');s.textContent='Pronti anche offline · '+D.spec.flat().length+' tragitti salvati';return}}await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;p.classList.add('warn');s.textContent='Salvataggio automatico in corso. Tieni aperta la pagina con Wi-Fi.';setTimeout(status,2500)}catch(e){p.classList.add('warn');s.textContent='Non posso verificare il salvataggio offline su questo browser. Riapri con Wi-Fi.'}}
render(q.has('stage'));status();
})();
