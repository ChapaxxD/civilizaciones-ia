/* CIVITAS — exploratory frontier without a finite list of predefined endings.
   Terrain is generated only after real exploration, from the world seed and
   the chosen direction. This is not an infinite resource generator: each
   discovered sector has finite stocks, natural renewal, and possible scarcity. */
export const DIRECTIONS=['inland','north','south'];
const seedHash=(value)=>{
 let n=2166136261;
 for(const ch of String(value))n=Math.imul(n^ch.charCodeAt(0),16777619);
 return n>>>0;
};
const rand=(seed)=>{let t=(seed+0x6d2b79f5)>>>0;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
const round=n=>Math.round(n*10)/10;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const TYPES=[
 {kind:'forest',name:'Bosque',weight:19,wood:[100,290],stone:[0,35],water:[12,90],food:[22,100],renew:[1.25,.7,1.4],danger:.06},
 {kind:'hills',name:'Cordillera',weight:16,wood:[4,65],stone:[150,390],water:[2,60],food:[3,34],renew:[.20,.4,.25],danger:.07},
 {kind:'wetland',name:'Humedal',weight:16,wood:[35,130],stone:[2,25],water:[150,440],food:[50,160],renew:[.5,20,2.6],danger:.05},
 {kind:'prairie',name:'Llanura',weight:17,wood:[20,100],stone:[18,75],water:[20,95],food:[45,190],renew:[.36,3.5,2.0],danger:.018},
 {kind:'badlands',name:'Tierras áridas',weight:14,wood:[0,24],stone:[30,190],water:[0,19],food:[0,27],renew:[.06,.25,.18],danger:.075},
 {kind:'valley',name:'Valle lejano',weight:11,wood:[35,180],stone:[15,140],water:[70,230],food:[45,155],renew:[.7,7,2.1],danger:.03},
 {kind:'scarce',name:'Terreno estéril',weight:7,wood:[0,5],stone:[0,15],water:[0,6],food:[0,9],renew:[0,.08,.04],danger:.12}
];
function choose(seed){
 let v=rand(seed)*TYPES.reduce((n,t)=>n+t.weight,0);
 for(const t of TYPES){v-=t.weight;if(v<=0)return t;}
 return TYPES.at(-1);
}
export function ensureFrontier(c){
 if(!c.frontier||typeof c.frontier!=='object'){
  c.frontier={q:0,r:0,progress:0,direction:'inland',discoveries:0};
 }
 if(!DIRECTIONS.includes(c.frontier.direction))c.frontier.direction='inland';
 return c.frontier;
}
export function sectorId(q,r){return 'exp-'+q+'-'+(r<0?'m'+(-r):'p'+r);}
export function nextSector(c,direction='inland'){
 if(!DIRECTIONS.includes(direction))throw Error('Dirección de exploración no válida.');
 const frontier=ensureFrontier(c),dq=direction==='inland'?1:0,dr=direction==='north'?-1:direction==='south'?1:0;
 let q=frontier.q,r=frontier.r;
 const known=new Set((c.ecology?.zones||[]).map(z=>z.id));
 // At least one coordinate changes, even if a known candidate already exists.
 do{
  q+=dq;r+=dr;
  if(!Number.isSafeInteger(q)||!Number.isSafeInteger(r))throw Error('La coordenada desborda la precisión numérica disponible.');
 }while(known.has(sectorId(q,r)));
 return {q,r,id:sectorId(q,r),direction};
}
export function generateSector(worldSeed,q,r){
 if(!Number.isSafeInteger(q)||q<0||!Number.isSafeInteger(r))throw Error('Coordenadas inválidas.');
 const id=sectorId(q,r),seed=seedHash(worldSeed+':'+id);
 const kind=choose(seed),value=(name,i)=>{
  const [min,max]=kind[name];return round(min+(max-min)*rand(seedHash(seed+':'+name+':'+i)));
 };
 const stocks={wood:value('wood',1),stone:value('stone',2),water:value('water',3),food:value('food',4)};
 const risk=round(clamp(kind.danger*(.65+rand(seedHash(seed+':risk'))*.9),0,.30));
 return {id,kind:kind.kind,name:kind.name+' · sector '+q+'/'+r,
  procedural:true,q,r,discovered:true,unlock:null,
  x:78+q*19,z:r*19,
  threat:risk,stock:{...stocks},max:{...stocks},
  renew:{wood:kind.renew[0],stone:0,water:kind.renew[1],food:kind.renew[2]}};
}
export function frontierCost(c){
 // Required effort rises with distance but does not become infinite;
 // a large, organized society can still go further.
 const f=ensureFrontier(c);
 return round(Math.min(21,7.0+Math.hypot(f.q,f.r)*.58));
}
export function expandFrontier(s,c,scouting,log){
 const f=ensureFrontier(c);
 if(!(scouting>0))return null;
 f.progress=round(f.progress+scouting);
 if(f.progress<frontierCost(c))return null;
 const spend=frontierCost(c);
 const candidate=nextSector(c,f.direction);
 const zone=generateSector(s.seed,candidate.q,candidate.r);
 c.ecology.zones.push(zone);
 f.q=candidate.q;f.r=candidate.r;f.progress=round(Math.max(0,f.progress-spend));f.discoveries++;
 log(c.id,'Exploradores descubrieron '+zone.name.toLowerCase()+'. Los recursos naturales reales de la zona ya se pueden investigar.','good');
 return zone;
}
export function frontierStatus(c){
 const f=c.frontier&&typeof c.frontier==='object'?c.frontier:{q:0,r:0,progress:0,direction:'inland',discoveries:0};
 const cost=round(Math.min(21,7+Math.hypot(f.q,f.r)*.58));
 return {direction:f.direction||'inland',progress:round(f.progress||0),nextDiscoveryCost:cost,
  discoveredSectors:f.discoveries||0,frontierCoordinates:{q:f.q||0,r:f.r||0},
  possibleDirections:DIRECTIONS,
  note:'Nuevas regiones se generan al explorar. Recursos y amenazas se desconocen hasta su descubrimiento; no hay una cantidad máxima prefijada de regiones.'};
}
