import {sectorId} from './frontier.js';
/* CIVITAS — read-only visual projection of the physical simulation.
   Never creates food, animals, projects or successful work from AI prose. */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number(v)||0));
const sideOf=c=>c.side===-1||c.id==='openai'?-1:1;
const stock=(zone,key)=>Math.max(0,Number(zone?.stock?.[key]||0));
export function constructionStage(progress){
 const v=clamp(progress,0,1);
 return v>=1?'complete':v<.26?'foundation':v<.56?'frame':v<.82?'shell':'finishing';
}
export const progressPercent=progress=>Math.round(clamp(progress,0,1)*100);
export function knownZone(c,id){return c.ecology?.zones?.find(z=>z.id===id&&z.discovered)||null;}
export function availableZone(c,key){
 return (c.ecology?.zones||[]).find(z=>z.discovered&&stock(z,key)>.05)||null;
}
export function citizenActivity(c,p){
 const side=sideOf(c);
 const center={name:'rest',x:18,z:3,work:false,source:'none'};
 if(p.civicAction==='protest')return {name:'protest',x:21,z:-12,work:false,source:'civic'};
 if(p.civicAction==='refuse'||p.refusesWork)return {...center,source:'refusal'};
 if(p.age<16||p.role==='child'||p.health<=10)return {...center,source:'unable'};
 const role=p.role;
 if(role==='builder'){
  const projects=(c.buildings||[]).filter(b=>Number(b.progress)<1);
  if(!projects.length)return {...center,name:'builder',source:'no-project'};
  const builders=(c.people||[]).filter(x=>x.age>=16&&x.health>10&&x.role==='builder'&&!x.refusesWork&&x.civicAction!=='refuse'&&x.civicAction!=='protest');
  const index=Math.max(0,builders.findIndex(x=>x.id===p.id));
  const focused=c.focusProjectId&&c.buildings[c.focusProjectId-1];
  const b=focused&&focused.progress<1?focused:projects[index%projects.length];
  return {name:'builder',x:Math.abs(b.x),z:b.z,work:true,source:'construction'};
 }
 if(role==='farmer'){
  const peers=(c.people||[]).filter(x=>x.age>=16&&x.health>10&&x.role==='farmer'&&!x.refusesWork&&x.civicAction!=='refuse'&&x.civicAction!=='protest');
  const rank=Math.max(0,peers.findIndex(x=>x.id===p.id));
  const orders=(c.lastDecision?.actions||[]).filter(a=>a.type==='harvest'&&a.resource==='food');
  const directive=orders[rank],orderedZone=directive&&knownZone(c,directive.zone);
  if(orderedZone&&stock(orderedZone,'food')>.05)return {name:'farmer',x:orderedZone.x,z:orderedZone.z,work:true,source:'ordered',zoneId:orderedZone.id};
  const farm=(c.buildings||[]).find(b=>b.kind==='farm'&&b.progress>=1);
  return farm?{name:'farmer',x:Math.abs(farm.x),z:farm.z,work:true,source:'farm'}:
   {name:'farmer',x:22,z:10,work:true,source:'cultivation'};
 }
 if(role==='explorer'){
  const explorers=(c.people||[]).filter(x=>x.age>=16&&x.health>10&&x.role==='explorer'&&!x.refusesWork&&x.civicAction!=='refuse'&&x.civicAction!=='protest');
  const index=Math.max(0,explorers.findIndex(x=>x.id===p.id));
  const animalOrders=(c.lastDecision?.actions||[]).filter(a=>a.type==='animal');
  if(index<animalOrders.length){
   const order=animalOrders[index],animal=(c.fauna||[]).find(a=>a.id===order.animalId&&a.health>0);
   if(animal&&(animal.status!=='wild'||knownZone(c,animal.zone))){
    return {name:'animal',x:animal.x,z:animal.z,work:true,source:'animal-order',animalId:animal.id,verb:order.verb};
   }
  }
  if(c.policy?.priority!=='explorer'&&!(c.lastDecision?.actions||[]).some(a=>a.type==='survey'))return {...center,name:'explorer',source:'not-assigned-to-scouting'};
  const next=(c.ecology?.zones||[]).find(z=>!z.discovered);
  // Deliberate survey orders determine where the citizen visibly scouts.
  const directed=(c.lastDecision?.actions||[]).some(a=>a.type==='survey');
  if(next&&!directed)return {name:'explorer',x:next.x,z:next.z,work:true,source:'scouting'};
  const f=c.frontier||{q:0,r:0,direction:'inland'};
  const d=f.direction||'inland';
  let q=(f.q||0)+(d==='inland'?1:0),r=(f.r||0)+(d==='north'?-1:d==='south'?1:0);
  const ids=new Set((c.ecology?.zones||[]).map(z=>z.id));
  for(let k=0;k<200&&ids.has(sectorId(q,r));k++){
   q+=d==='inland'?1:0;r+=d==='north'?-1:d==='south'?1:0;
  }
  return {name:'explorer',x:78+q*19,z:r*19,work:true,source:'frontier',direction:d};
 }
 const resource=({water:'water',wood:'wood',stone:'stone'})[role];
 if(resource){
  const peers=(c.people||[]).filter(x=>x.age>=16&&x.health>10&&x.role===role&&!x.refusesWork&&x.civicAction!=='refuse'&&x.civicAction!=='protest');
  const rank=Math.max(0,peers.findIndex(x=>x.id===p.id));
  const orders=(c.lastDecision?.actions||[]).filter(a=>a.type==='harvest'&&a.resource===resource);
  const directive=orders[rank];
  const direct=directive&&stock(knownZone(c,directive.zone),resource)>.05?directive:null;
  const zone=direct?knownZone(c,direct.zone):availableZone(c,resource);
  if(!zone)return {...center,name:role,source:'depleted'};
  if(role==='water'){
   const well=(c.buildings||[]).find(b=>b.kind==='well'&&b.progress>=1);
   if(well)return {name:'water',x:Math.abs(well.x),z:well.z,work:true,source:'well',zoneId:zone.id};
  }
  return {name:role,x:zone.x,z:zone.z,work:true,source:direct?'ordered':'natural',zoneId:zone.id};
 }
 return center;
}
export function workMood(p,activity){
 return !!activity.work&&Number(p.health)>10&&!p.refusesWork&&p.civicAction!=='protest'&&p.civicAction!=='refuse';
}
export function timeOfDay(state){
 const h=Number(state.hour||0);return h>=18||h<6?'night':h<12?'morning':'afternoon';
}
export function visualStock(value){
 const n=Math.max(0,Number(value)||0);
 return {value:Math.round(n*10)/10,level:n<.05?0:Math.min(6,Math.max(1,Math.ceil(n/22))),
  label:n<.05?'Agotado':n<12?'Muy bajo':n<35?'Bajo':n<100?'Medio':'Abundante'};
}
export function visualZone(c,zone){
 const discovered=!!zone?.discovered;
 const max=zone?.max||{};
 const ratio=key=>clamp(stock(zone,key)/Math.max(.1,Number(max[key]||0)),0,1);
 return {id:zone.id,name:zone.name,discovered,
  x:sideOf(c)*Math.abs(zone.x),z:zone.z,
  wood:ratio('wood'),water:ratio('water'),food:ratio('food'),stone:ratio('stone'),
  stocks:{wood:stock(zone,'wood'),water:stock(zone,'water'),food:stock(zone,'food'),stone:stock(zone,'stone')}};
}
export function sceneWorkSites(c){
 const side=sideOf(c);
 const builds=(c.buildings||[]).map((b,i)=>({b,i})).filter(({b})=>Number(b.progress)<1);
 const roleLabels={farmer:'Cultivo',water:'Agua',wood:'Tala',stone:'Cantera',explorer:'Exploración',animal:'Encuentro animal'};
 const ico={farmer:'🌾',water:'💧',wood:'🪓',stone:'⛏',explorer:'🧭',animal:'🐾'};
 const assignments=new Map();
 for(const p of c.people||[]){
  const job=citizenActivity(c,p);
  if(!workMood(p,job)||!roleLabels[job.name]&&!['builder'].includes(job.name))continue;
  const x=side*Math.abs(job.x),z=job.z,key=[job.name,Math.round(x),Math.round(z)].join('|');
  if(!assignments.has(key))assignments.set(key,{name:job.name,x,z,count:0,source:job.source});
  assignments.get(key).count++;
 }
 const out=builds.slice(0,12).map(({b,i})=>{
  const n=[...assignments.values()].filter(job=>job.name==='builder'&&Math.hypot(job.x-b.x,job.z-b.z)<3).reduce((sum,j)=>sum+j.count,0);
  const names={farm:'Granja',well:'Pozo',house:'Vivienda',lumberyard:'Aserradero',watchtower:'Torre',store:'Depósito'};
  return {id:c.id+':build:'+i,type:'building',index:i,x:b.x,z:b.z,y:5.4,
   text:(names[b.kind]||'Obra')+' '+progressPercent(b.progress)+'%',detail:n+' constructor(es) asignados',count:n};
 });
 for(const j of [...assignments.values()].filter(j=>j.name!=='builder').sort((a,b)=>b.count-a.count).slice(0,5)){
  out.push({id:c.id+':'+j.name+':'+j.x+':'+j.z,type:'activity',x:j.x,z:j.z,y:3.8,
   text:ico[j.name]+' '+(j.name==='farmer'&&j.source==='ordered'?'Recolección silvestre':roleLabels[j.name]),detail:j.count+' asignados',count:j.count});
 }
 return out;
}
export function sceneFacts(c){
 const resources={};
 for(const key of ['food','water','wood','stone'])resources[key]=visualStock(c.resources?.[key]);
 const assignments={},inactive={protest:0,refusal:0,children:0,unable:0,withoutTask:0};let fieldWorkers=0;
 for(const p of c.people||[]){
  const job=citizenActivity(c,p);
  if(workMood(p,job)){assignments[job.name]=(assignments[job.name]||0)+1;if(job.name==='farmer'&&job.source!=='ordered')fieldWorkers++;}
  else if(p.civicAction==='protest')inactive.protest++;
  else if(p.refusesWork||p.civicAction==='refuse')inactive.refusal++;
  else if(p.age<16||p.role==='child')inactive.children++;
  else if(p.health<=10)inactive.unable++;
  else inactive.withoutTask++;
 }
 return {faction:c.id,population:(c.people||[]).length,assignments,fieldWorkers,inactive,resources,
  projects:(c.buildings||[]).filter(b=>Number(b.progress)<1).length,
  regions:(c.ecology?.zones||[]).filter(z=>z.discovered).map(z=>visualZone(c,z)),
  animals:(c.fauna||[]).filter(a=>a.health>0&&(a.status!=='wild'||knownZone(c,a.zone))).length};
}
// A representative journey is an assignment route, not an assertion that
// a shipment has been physically produced or delivered.
export function citizenRoute(c,p){
 const activity=citizenActivity(c,p),side=sideOf(c);
 return {activity,origin:{x:side*17.8,z:2},destination:{x:side*Math.abs(activity.x),z:activity.z},
  active:workMood(p,activity)};
}
