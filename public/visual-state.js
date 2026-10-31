/* Visual-only interpretation of the physical game state.
   Pure functions: safe to test without WebGL or changing the simulation. */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number(v)||0));
export function constructionStage(progress){
 const value=clamp(progress,0,1);
 if(value>=1)return 'complete';
 if(value<.26)return 'foundation';
 if(value<.56)return 'frame';
 if(value<.82)return 'shell';
 return 'finishing';
}
export function progressPercent(progress){return Math.round(clamp(progress,0,1)*100);}
export function knownZone(c,name){return c.ecology?.zones?.find(z=>z.id===name&&z.discovered)||null;}
export function citizenActivity(c,p){
 if(p.civicAction==='protest')return {name:'protest',x:21,z:-12,work:false};
 if(p.civicAction==='refuse'||p.refusesWork)return {name:'rest',x:17,z:6,work:false};
 if(p.age<16||p.role==='child')return {name:'rest',x:18,z:2,work:false};
 const building=c.buildings?.find(b=>b.progress<1);
 const known=(name)=>knownZone(c,name);
 const action=(c.lastDecision?.actions||[]).find(a=>a.type==='harvest'&&
  ((p.role==='farmer'&&a.resource==='food')||(p.role==='water'&&a.resource==='water')||
   (p.role==='wood'&&a.resource==='wood')||(p.role==='stone'&&a.resource==='stone'))&&known(a.zone));
 const coords=action&&known(action.zone);
 if(coords)return {name:p.role,x:coords.x,z:coords.z,work:true,source:'ordered'};
 if(p.role==='builder')return building?{name:'builder',x:Math.abs(building.x||19),z:building.z||0,work:true}:{name:'builder',x:19,z:0,work:false};
 if(p.role==='farmer'){
  const farm=c.buildings?.find(b=>b.kind==='farm'&&b.progress===1);
  return farm?{name:'farmer',x:Math.abs(farm.x||22),z:farm.z||10,work:true}:{name:'farmer',x:22,z:10,work:true};
 }
 if(p.role==='water'){
  const well=c.buildings?.find(b=>b.kind==='well'&&b.progress===1);
  return well?{name:'water',x:Math.abs(well.x||15),z:well.z||0,work:true}:{name:'water',x:9,z:-12,work:true};
 }
 if(p.role==='wood')return known('forest')?{name:'wood',x:42,z:-19,work:true}:{name:'wood',x:31,z:-20,work:true};
 if(p.role==='stone')return known('hills')?{name:'stone',x:53,z:20,work:true}:{name:'stone',x:25,z:17,work:true};
 if(p.role==='explorer'){
  const undiscovered=c.ecology?.zones?.find(z=>!z.discovered);
  return undiscovered?{name:'explorer',x:undiscovered.x,z:undiscovered.z,work:true}:{name:'explorer',x:58,z:-14,work:true};
 }
 return {name:'rest',x:18,z:0,work:false};
}
export function timeOfDay(state){
 const hour=Number(state.hour??0);
 if(hour>=18||hour<6)return 'night';
 if(hour<12)return 'morning';
 return 'afternoon';
}
export function workMood(person,activity){
 return activity.work&&person.health>15&&person.hunger<95&&person.thirst<95;
}
export function animalWorldTypes(){
 // Decorative wildlife: does not imply simulated animal entities, reproduction or taming.
 return {forest:['wolf','deer','rabbit'],frontier:['wolf','goat','deer'],lagoon:['goat','rabbit']};
}

/* Labels follow concrete physical work assignments; they never infer executed
   actions from free-form AI narrative. Coordinates match Three.js world space. */
export function sceneWorkSites(c){
 const side=c.id==='openai'?-1:1;
 const buildings=(c.buildings||[]).map((b,i)=>({b,i})).filter(x=>(x.b.progress||0)<1);
 const roleLabels={farmer:'Cultivo',water:'Agua',wood:'Tala',stone:'Cantera',explorer:'Exploración',builder:'Obra'};
 const icon={farmer:'🌾',water:'💧',wood:'🪓',stone:'⛏',explorer:'🧭',builder:'🛠'};
 const workers=new Map();
 for(const p of c.people||[]){
  const job=citizenActivity(c,p);
  if(!job.work||!roleLabels[job.name]||!workMood(p,job))continue;
  const key=[job.name,Math.round(job.x),Math.round(job.z)].join('|');
  if(!workers.has(key))workers.set(key,{name:job.name,x:side*Math.abs(job.x),z:job.z,count:0});
  workers.get(key).count++;
 }
 const out=buildings.slice(0,6).map(({b,i})=>{
  const count=[...workers.values()].filter(v=>v.name==='builder'&&Math.hypot(v.x-b.x,v.z-b.z)<4).reduce((s,v)=>s+v.count,0);
  const names={farm:'Granja',well:'Pozo',house:'Vivienda',lumberyard:'Aserradero',watchtower:'Torre',store:'Depósito'};
  return {id:c.id+':build:'+i,type:'building',index:i,x:b.x,z:b.z,y:5.3,
   text:(names[b.kind]||'Obra')+' '+Math.round((b.progress||0)*100)+'%',
   detail:count+' constructor(es)',count};
 });
 for(const job of [...workers.values()].filter(v=>v.count>0&&v.name!=='builder').sort((a,b)=>b.count-a.count).slice(0,3)){
  out.push({id:c.id+':'+job.name+':'+job.z,type:'activity',x:job.x,z:job.z,y:3.7,
   text:icon[job.name]+' '+roleLabels[job.name],detail:job.count+' trabajando',count:job.count});
 }
 return out;
}
