/* Offline walking graph, OSM raw ways. No network used by routing. */
(function(root){
'use strict';
const BOUNDS=[48.834,2.273,48.902,2.407];
const TILES=[];for(let y=0;y<3;y++)for(let x=0;x<3;x++)TILES.push([BOUNDS[0]+y*(BOUNDS[2]-BOUNDS[0])/3,BOUNDS[1]+x*(BOUNDS[3]-BOUNDS[1])/3,BOUNDS[0]+(y+1)*(BOUNDS[2]-BOUNDS[0])/3,BOUNDS[1]+(x+1)*(BOUNDS[3]-BOUNDS[1])/3].map(n=>+n.toFixed(5)));
const meters=(a,b)=>Math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*73170);
const inBounds=p=>p&&p[0]>=BOUNDS[0]&&p[0]<=BOUNDS[2]&&p[1]>=BOUNDS[1]&&p[1]<=BOUNDS[3];
function normalize(raw){
 if(!raw||!Array.isArray(raw.elements)||raw.remark)throw Error('Risposta cartografica incompleta');
 const ways=raw.elements.filter(w=>w.type==='way'&&w.nodes&&w.geometry&&w.nodes.length===w.geometry.length&&w.nodes.length>1&&w.geometry.every(p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon))).map(w=>({id:w.id,n:w.nodes,p:w.geometry.map(o=>[o.lat,o.lon]),t:{highway:w.tags?.highway||'',name:w.tags?.name||'',foot:w.tags?.foot||'',access:w.tags?.access||'',onewayFoot:w.tags?.['oneway:foot']||'',motorroad:w.tags?.motorroad||'',area:w.tags?.area||'',sidewalk:w.tags?.sidewalk||'',waterway:w.tags?.waterway||''}}));
 if(!ways.some(w=>w.t.highway))throw Error('Nessuna strada ricevuta');
 return ways;
}
function walkable(t){
 const ok=/^(primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|service|footway|path|steps|cycleway|track|corridor|primary_link|secondary_link|tertiary_link|crossing)$/.test(t.highway);
 return ok&&!['no','private','use_sidepath'].includes(t.foot)&&!(t.motorroad==='yes')&&(!['no','private','customers'].includes(t.access)||['yes','designated','permissive'].includes(t.foot))&&!(t.highway==='cycleway'&&!['yes','designated','permissive'].includes(t.foot))&&!(t.sidewalk==='no'&&/^(primary|secondary|tertiary)/.test(t.highway)&&t.foot!=='yes');
}
function graph(ways){
 const nodes=new Map(),edges=new Map(),cells=new Map();
 function add(id,pt){if(!nodes.has(id)){nodes.set(id,pt);const key=Math.floor(pt[0]*500)+','+Math.floor(pt[1]*500);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(id);}}
 function edge(a,b,e){if(!edges.has(a))edges.set(a,[]);edges.get(a).push({...e,to:b});}
 for(const w of ways){if(!walkable(w.t))continue;
 for(let i=1;i<w.n.length;i++){const a=w.n[i-1],b=w.n[i];if(a===b)continue;const pa=w.p[i-1],pb=w.p[i],len=meters(pa,pb);if(!len||len>1500)continue;add(a,pa);add(b,pb);
 const e={len,cost:len*(w.t.highway==='steps'?1.5:/^(primary|secondary)/.test(w.t.highway)?1.2:1),name:w.t.name|| (w.t.highway==='steps'?'Scalinata':w.t.highway==='crossing'?'Attraversamento':'Percorso pedonale / strada senza nome')};
 if(w.t.onewayFoot!=='-1')edge(a,b,e);if(!['yes','1','true'].includes(w.t.onewayFoot))edge(b,a,e);
 }}
 return {nodes,edges,cells};
}
function nearest(g,p,max=210){
 if(!inBounds(p))return null;
 const x=Math.floor(p[0]*500),y=Math.floor(p[1]*500);
 let best=null,dist=max;
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const id of g.cells.get((x+i)+','+(y+j))||[]){const d=meters(g.nodes.get(id),p);if(d<dist){best=id;dist=d;}}
 return best===null?null:{id:best,dist};
}
class Heap{
 constructor(){this.a=[];}
 push(item){let a=this.a,i=a.length;a.push(item);while(i>0){let p=(i-1)>>1;if(a[p][0]<=item[0])break;a[i]=a[p];i=p;a[i]=item;}}
 pop(){let a=this.a;if(!a.length)return null;const top=a[0],last=a.pop();if(a.length){let i=0;a[0]=last;while(true){let c=i*2+1;if(c>=a.length)break;if(c+1<a.length&&a[c+1][0]<a[c][0])c++;if(a[c][0]>=last[0])break;a[i]=a[c];i=c;a[i]=last;}}return top;}
}
function route(g,from,to){
 const start=nearest(g,from),end=nearest(g,to);
 if(!start||!end)return {error:'Uno dei punti è troppo lontano dalla rete pedonale scaricata. Seleziona un punto sulla strada.'};
 const frontier=new Heap(),cost=new Map([[start.id,0]]),prev=new Map();
 frontier.push([0,start.id,0]);
 let f;while((f=frontier.pop())){const [,u,base]=f;if(base!==cost.get(u))continue;if(u===end.id)break;
 for(const e of g.edges.get(u)||[]){const n=base+e.cost;if(n<(cost.get(e.to)??Infinity)){cost.set(e.to,n);prev.set(e.to,{from:u,...e});frontier.push([n+meters(g.nodes.get(e.to),g.nodes.get(end.id)),e.to,n]);}}
 }
 if(!cost.has(end.id))return {error:'Nessun percorso pedonale continuo nei dati disponibili. Verifica le zone scaricate o usa la metro.'};
 let u=end.id,segments=[];while(u!==start.id){const e=prev.get(u);if(!e)return {error:'Percorso incompleto'};segments.push({from:g.nodes.get(e.from),to:g.nodes.get(u),name:e.name,len:e.len});u=e.from;}segments.reverse();
 const track=[g.nodes.get(start.id),...segments.map(s=>s.to)],distance=segments.reduce((n,s)=>n+s.len,0),steps=[];
 function bearing(s){return (Math.atan2((s.to[1]-s.from[1])*73170,(s.to[0]-s.from[0])*111195)*180/Math.PI+360)%360;}
 const direction=deg=>['N','NE','E','SE','S','SO','O','NO'][Math.round(deg/45)%8];
 const angle=(a,b)=>Math.abs((a-b+540)%360-180);
 for(const s of segments){const last=steps[steps.length-1],deg=bearing(s);const sharp=last&&last.len>=18&&s.len>=8&&angle(bearing(last),deg)>=55;
 if(last&&last.name===s.name&&!sharp){last.len+=s.len;last.to=s.to;last.dir=direction(bearing(last));}
 else steps.push({name:s.name,len:s.len,dir:direction(deg),from:s.from,to:s.to});}
 return {track,distance,steps,startGap:start.dist,endGap:end.dist};
}
root.ParisCore={BOUNDS,TILES,meters,inBounds,normalize,graph,nearest,route,walkable};
})(typeof window==='undefined'?globalThis:window);
