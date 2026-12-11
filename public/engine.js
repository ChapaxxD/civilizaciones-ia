/* CIVITAS — simulation engine. No model responses or endings are hardcoded. */
import {ensureEcology,environmentDay,environmentSummary,knownStock} from './ecology.js';
import {ensureSociety,societySummary,socialDay,citizenCouncilDecision,autonomousMigration} from './society.js';
import {validateActions,prepareActions,executeHarvest,actionSummary} from './actions.js';
import {ensureFauna,faunaStep,animalSummary,introduceSectorFauna} from './fauna.js';
import {constructionSite,settlementCapacity} from './settlement.js';
import {validateDeveloperNote,ensureMailbox,submitDeveloperNote,developerReceipts,NOTE_TYPES,NOTE_LIMITS} from './developer-mailbox.js';
import {ensureBridge,hasContact,bridgeSummary,advanceBridge,recordMessages,dialogueSummary,MESSAGE_LIMIT} from './contact.js';
import {validateLaborPlan,validateRestPlan,assignWorkforce,roleEfficiency,roleSkillMultiplier,roleFatigueMultiplier,updateFatigue,trainWorkers,recordLaborShift,laborSummary,LABOR_ROLES} from './labor.js';
export const FACTIONS = [{id:'openai',name:'Civilización A',color:'#3dd6b5'},{id:'gemini',name:'Civilización B',color:'#a49bff'}];
export const ROLES = ['farmer','water','wood','stone','builder','explorer'];
export const BUILDINGS = {
  farm:{label:'Granja',cost:{wood:12,stone:3},housing:0},
  house:{label:'Vivienda',cost:{wood:18,stone:5},housing:5},
  well:{label:'Pozo',cost:{wood:6,stone:14},housing:0},
  lumberyard:{label:'Aserradero',cost:{wood:14,stone:8},housing:0},
  store:{label:'Depósito',cost:{wood:20,stone:12},housing:0},
  watchtower:{label:'Torre de vigilancia',cost:{wood:22,stone:20},housing:0}
};
const FIRST=['Alma','Bruno','Clara','Diego','Elena','Félix','Gala','Hugo','Inés','Julián','Luna','Mara','Noel','Olivia','Pablo','Rosa','Sofía','Tomás','Vera','Yago','Nora','Leo','Mila','Ariel'];
const seedRand=(state)=>{state.rng=(Math.imul(state.rng,1664525)+1013904223)>>>0;return state.rng/4294967296};
const rand=(s,a,b)=>a+(b-a)*seedRand(s);
const round=x=>Math.round(x*10)/10;
const roundConstruction=x=>Math.round(x*100000)/100000;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const record=(s,who,text,type='info')=>s.events.unshift({day:s.day, hour:Number(s.hour??0)===24?0:Number(s.hour??0),who,text,type,id:s.eventId++});
export const housing=c=>c.buildings.reduce((n,b)=>n+(b.progress===1?(BUILDINGS[b.kind]?.housing||0):0),0);
export function createWorld(seed=34791){
 const s={version:2,seed,rng:seed>>>0,day:0,hour:0,contactDay:null,eventId:1,weather:'Templado',events:[], mode:'demo',civilizations:[]};
 ensureBridge(s);
 ensureMailbox(s);
 const initialRng=s.rng;
 for(const f of FACTIONS){
  // Both societies begin with identical human attributes; only their territory differs.
  s.rng=initialRng;
  const side=f.id==='openai'?-1:1;
  const c={id:f.id,name:f.name,side,people:[],resources:{food:65,water:70,wood:45,stone:28},buildings:[{kind:'house',x:side*20,z:-3,progress:1},{kind:'house',x:side*16,z:3,progress:1}],allocation:{farmer:3,water:2,wood:2,stone:1,builder:1,explorer:1},policy:{priority:'food',build:'farm',stance:'isolation'},history:[],lastDecision:null,relationship:0,discoveries:[],deaths:0,births:0};
  for(let i=0;i<10;i++)c.people.push({id:f.id+'-'+i,name:FIRST[i],age:18+Math.floor(rand(s,0,27)),health:100,hunger:10+rand(s,0,10),thirst:10+rand(s,0,10),fatigue:rand(s,0,20),happiness:65+rand(s,0,20),role:ROLES[i%6],x:side*(18+rand(s,-4,4)),z:rand(s,-6,6)});
  ensureEcology(c);
  ensureSociety(c);
  ensureFauna(c,s.seed);
  s.civilizations.push(c);
 }
 record(s,'world','Dos comunidades humanas nacen en territorios aislados. No saben que existe otra sociedad.','world');
 return s;
}
export function defaultDecision(c,s){
 const p=c.people.length, r=c.resources;
 const eco=ensureEcology(c);
 const undiscovered=true; // The procedural frontier has no predefined final region.
 const needLand=settlementCapacity(c).remainingSites<1;
 const priority=r.water<p*1.7?'water':r.food<p*1.7?'food':
 (undiscovered&&(needLand||knownStock(c,'wood')<42||knownStock(c,'stone')<20||knownStock(c,'water')<65))?'explorer':
 r.wood<25?'wood':r.stone<13?'stone':housing(c)<=p+1?'build':'food';
 const build=housing(c)<=p+2?'house':c.buildings.filter(b=>b.kind==='farm').length<Math.ceil(p/7)?'farm':r.water<p*3?'well':c.buildings.filter(b=>b.kind==='lumberyard').length<1?'lumberyard':'farm';
 let stance='isolation';
 if(hasContact(s)){stance=(r.food<p*2||r.water<p*2)?'trade':'cooperate';if(c.relationship< -20)stance='defend';}
 const contact=hasContact(s);
 const other=contact?s.civilizations.find(v=>v.id!==c.id):null;
 const requestFood=contact&&p&&r.food<p*1.8?Math.min(25,Math.max(0,Math.ceil(p*3-r.food))):0;
 const requestWater=contact&&p&&r.water<p*1.8?Math.min(25,Math.max(0,Math.ceil(p*3-r.water))):0;
 const incomingRequest=other?.lastDecision;
 const donateFood=contact&&other?.people.length&&incomingRequest?.requestFood>0&&r.food>p*4?Math.min(25,incomingRequest.requestFood,Math.max(0,Math.floor(r.food-p*3))):0;
 const donateWater=contact&&other?.people.length&&incomingRequest?.requestWater>0&&r.water>p*4?Math.min(25,incomingRequest.requestWater,Math.max(0,Math.floor(r.water-p*3))):0;
 const plea=requestFood||requestWater;
 const help=donateFood||donateWater;
 return {priority,build,stance:plea||help?'cooperate':stance,
 reason:`Priorizar ${priority==='food'?'alimentos':priority==='water'?'agua':priority==='build'?'vivienda':priority==='wood'?'madera':priority==='explorer'?'exploración':'piedra'} según las reservas de la comunidad.`,
 offerFood:0,offerWood:0,requestFood,requestWater,donateFood,donateWater,acceptAid:true,
 message:plea?'Nuestra comunidad necesita ayuda urgente con alimentos o agua.':help?'Podemos ofrecer suministros sin exigir pago.':'',civicPolicy:'none'};
}
export function cleanDecision(raw,c,s){
 const d=raw&&typeof raw==='object'?raw:{};
 const allow=(value,values,fallback)=>values.includes(value)?value:fallback;
 const base=defaultDecision(c,s);
 const qty=v=>clamp(Math.floor(Number(v)||0),0,25);
 const out={actions:validateActions(d.actions),surveyDirection:d.surveyDirection??c.frontier?.direction??'inland',priority:allow(d.priority,ROLES.concat('build'),base.priority),build:allow(d.build,Object.keys(BUILDINGS),base.build),stance:allow(d.stance,['isolation','cooperate','trade','defend','raid'],base.stance),reason:String(d.reason||base.reason).slice(0,230),offerFood:qty(d.offerFood),offerWood:qty(d.offerWood),requestFood:qty(d.requestFood??base.requestFood),requestWater:qty(d.requestWater??base.requestWater),donateFood:qty(d.donateFood??base.donateFood),donateWater:qty(d.donateWater??base.donateWater),acceptAid:typeof d.acceptAid==='boolean'?d.acceptAid:base.acceptAid,message:String(d.message??base.message??'').slice(0,MESSAGE_LIMIT),objective:String(d.objective??c.lastDecision?.objective??'').slice(0,480),developerNote:validateDeveloperNote(d.developerNote),laborPlan:validateLaborPlan(d.laborPlan===undefined?c.laborPlan??null:d.laborPlan),restPlan:validateRestPlan(d.restPlan===undefined?c.restPlan??null:d.restPlan),civicPolicy:allow(d.civicPolicy,['none','dialogue','relief','coercion'],'none')};
 if(!['inland','north','south'].includes(out.surveyDirection))out.surveyDirection='inland';
 if(!hasContact(s)){out.stance='isolation';out.offerFood=0;out.offerWood=0;out.requestFood=0;out.requestWater=0;out.donateFood=0;out.donateWater=0;out.message='';}
 return out;
}
function assignPeople(c,priority,plan,rest){return assignWorkforce(c,priority,plan,rest);}
function addBuilding(s,c,kind){
 const k=BUILDINGS[kind];if(!k||Object.keys(k.cost).some(key=>c.resources[key]<k.cost[key]))return false;
 const site=constructionSite(c);
 if(!site)return false;
 for(const [key,value] of Object.entries(k.cost))c.resources[key]-=value;
 c.buildings.push({kind,x:site.x,z:site.z,zone:site.zone,progress:.15,startedDay:s.day,startedHour:Number(s.hour||0)});
 record(s,c.id,`Inició la construcción de ${k.label.toLowerCase()}.`,'build');return true;
}
function workDay(s,c,fraction=1,finishDay=true){
 const r=c.resources,n=c.people.length;if(n===0)return;
 let p=c.policy;
 const onStrike=c.people.filter(p=>p.refusesWork);
 const workers={...c.allocation};for(const p of onStrike)workers[p.role]=Math.max(0,workers[p.role]-1);
 const worked={...workers};
 const beforeSkills=Object.fromEntries(c.people.map(p=>[p.id,{...(p.skills||{})}]));
 const preHarvest=Object.fromEntries(['food','water','wood','stone'].map(k=>[k,Number(r[k])||0]));
 const adults=c.people.filter(h=>LABOR_ROLES.includes(h.role)&&!h.refusesWork);
 const productive=adults.reduce((v,h)=>v+Math.max(.15,h.health/100)*(h.hunger>75?.55:1)*(h.thirst>75?.5:1),0)/Math.max(1,adults.length);
 const effectiveness=Object.fromEntries(LABOR_ROLES.map(role=>[role,roleEfficiency(c,role)]));
 const skillEffects=Object.fromEntries(LABOR_ROLES.map(role=>[role,roleSkillMultiplier(c,role)]));
 const fatigueEffects=Object.fromEntries(LABOR_ROLES.map(role=>[role,roleFatigueMultiplier(c,role)]));
 const priorSearch=c.ecology?.search||0;
 const farms=c.buildings.filter(b=>b.kind==='farm'&&b.progress===1).length;
 const wells=c.buildings.filter(b=>b.kind==='well'&&b.progress===1).length;
 const yards=c.buildings.filter(b=>b.kind==='lumberyard'&&b.progress===1).length;
 executeHarvest(c,workers,productive,fraction,(who,message,type)=>record(s,who,message,type));
 const targeted=Object.fromEntries(['food','water','wood','stone'].map(k=>[k,Math.max(0,(Number(r[k])||0)-preHarvest[k])]));
 faunaStep(s,c,workers,()=>seedRand(s),(who,message,type)=>record(s,who,message,type),fraction);
 const oldZones=new Set(c.ecology.zones.map(z=>z.id));
 const nature=environmentDay(s,c,workers,productive,{farms,wells,yards},()=>seedRand(s),(who,message,type)=>record(s,who,message,type),fraction,effectiveness);
 for(const zone of c.ecology.zones)if(!oldZones.has(zone.id)){
  const newAnimals=introduceSectorFauna(c,zone,s.seed);
  if(newAnimals.length)record(s,c.id,'La expedición identificó '+newAnimals.length+' animales en '+zone.name+'.','good');
 }
 for(const key of ['food','water','wood','stone'])r[key]+=nature[key];
 const incomplete=c.buildings.filter(b=>b.progress<1);
 let totalConstructionProgress=0;
 const focus=c.focusProjectId?c.buildings[c.focusProjectId-1]:null;
 const active=focus&&focus.progress<1?[focus]:incomplete;
 let constructionPerformed=false;
 for(const b of active){
  // Progress stays fractional across shifts. Rounding to tenths previously
  // erased valid increments when several structures were open.
  const delta=Math.max(0,workers.builder)*effectiveness.builder*.20*fraction/Math.max(1,active.length);
  const old=b.progress;b.progress=Math.min(1,roundConstruction(b.progress+delta));
  if(b.progress>old){constructionPerformed=true;totalConstructionProgress+=(b.progress-old)*100;}
 }
 trainWorkers(c,{
  farmer:(nature.foodFromFarms>0||targeted.food>0)&&worked.farmer>0,
  water:(nature.water>0||targeted.water>0)&&worked.water>0,
  wood:(nature.wood>0||targeted.wood>0)&&worked.wood>0,
  stone:(nature.stone>0||targeted.stone>0)&&worked.stone>0,
  explorer:(c.ecology?.search||0)>priorSearch&&workers.explorer>0,
  builder:constructionPerformed
 },fraction);
 recordLaborShift(c,{
  day:s.day,hour:s.hour??0,worked,beforeSkills,efficiencies:effectiveness,skillEffects,fatigueEffects,
  constructionPoints:totalConstructionProgress,explorationPoints:Math.max(0,(c.ecology?.search||0)-priorSearch),
  outputs:{farmer:(nature.foodFromFarms||0)+targeted.food,water:(nature.water||0)+targeted.water,
   wood:(nature.wood||0)+targeted.wood,stone:(nature.stone||0)+targeted.stone,
   builder:totalConstructionProgress,explorer:Math.max(0,(c.ecology?.search||0)-priorSearch)}
 });
 updateFatigue(c,fraction,housing(c));
 const ongoing=c.buildings.filter(b=>b.progress<1).length;
 if(!ongoing&&workers.builder>0&&!c.focusProjectId&&c.lastDecision?.source!=='manual') addBuilding(s,c,p.build);
 // People consume vital resources regardless of political decisions.
 const ration=c.ration||{food:1,water:1};
 const foodNeed=n*.87*fraction*ration.food,waterNeed=n*1.18*fraction*ration.water;
 const foodCoverage=Math.min(1,r.food/foodNeed),waterCoverage=Math.min(1,r.water/waterNeed);
 r.food=Math.max(0,r.food-foodNeed);r.water=Math.max(0,r.water-waterNeed);
 for(const h of [...c.people]){
   h.hunger=clamp(h.hunger+((1-foodCoverage)*29+(1-ration.food)*18-(foodCoverage>.99?5:0))*fraction,0,100);
   h.thirst=clamp(h.thirst+((1-waterCoverage)*39+(1-ration.water)*24-(waterCoverage>.99?7:0))*fraction,0,100);
   // La fatiga ahora surge del trabajo o del descanso, no del azar.
   const deprivation=Math.max(0,h.hunger-63)*.24+Math.max(0,h.thirst-63)*.38;
   h.health=clamp(h.health-deprivation*fraction+(deprivation===0?1.3*fraction:0)-(h.fatigue>90&&!h.resting?.6*fraction*4:0),0,100);
   h.happiness=clamp(h.happiness+((foodCoverage===1&&waterCoverage===1?1.1:-3.7)-(h.health<50?2:0))*fraction,0,100);
   h.age=Math.round((h.age+fraction/365)*1000000)/1000000;
   if(h.health<=0){c.people.splice(c.people.indexOf(h),1);c.deaths++;record(s,c.id,`${h.name} murió tras sufrir privaciones prolongadas.`,'danger');}
 }
 const canBirth=c.people.filter(h=>h.age>=18).length>=2&&c.people.length<housing(c)&&r.food>n*3&&r.water>n*3;
 if(finishDay&&canBirth&&seedRand(s)<.014){let h={id:c.id+'-new-'+s.day+'-'+c.births,name:FIRST[Math.floor(rand(s,0,FIRST.length))],age:0,health:100,hunger:0,thirst:0,fatigue:5,happiness:75,role:'child',x:c.side*(17+rand(s,-3,3)),z:rand(s,-4,4)};c.people.push(h);c.births++;record(s,c.id,`Nació ${h.name}. La población alcanzó ${c.people.length} habitantes.`,'good');}
 for(const k of Object.keys(r))r[k]=round(clamp(r[k],0,999));
 if(foodCoverage<.5)record(s,c.id,'La escasez de alimentos afecta a la población.','danger');
 if(waterCoverage<.5)record(s,c.id,'La falta de agua amenaza la salud de los habitantes.','danger');
 if(finishDay)c.history.push({day:s.day,population:c.people.length,food:r.food,water:r.water,wood:r.wood,stone:r.stone,wellbeing:round(c.people.reduce((a,p)=>a+p.happiness,0)/(c.people.length||1))});
 if(c.history.length>180)c.history.shift();
}
function interact(s){
 if(!hasContact(s))return;
 const [a,b]=s.civilizations;const da=a.policy,db=b.policy;
 if(!a.people.length||!b.people.length)return;
 if(['trade','cooperate'].includes(da.stance)&&['trade','cooperate'].includes(db.stance)){
  // Exchanges happen only when two governments consent and have actual goods.
  const ab=Math.min(a.resources.food,da.offerFood),ba=Math.min(b.resources.wood,db.offerWood);
  if(ab>0&&ba>0){a.resources.food=round(a.resources.food-ab);b.resources.food=round(b.resources.food+ab);b.resources.wood=round(b.resources.wood-ba);a.resources.wood=round(a.resources.wood+ba);record(s,'world',`Intercambio: ${a.name} entregó ${ab} alimentos y ${b.name} entregó ${ba} de madera.`,'good');a.relationship+=5;b.relationship+=5;}
  else if(seedRand(s)<.12){record(s,'world','Ambas comunidades mantienen contacto pacífico a través del puente.','good');a.relationship+=1;b.relationship+=1;}
 }

 // La ayuda humanitaria es unilateral: no requiere pago ni un intercambio simétrico.
 // Todas las decisiones se eligieron a partir del mismo estado anterior al turno.
 const gifts=[];
 for(const [sender,recipient] of [[a,b],[b,a]]){
  const d=sender.policy;
  if(!sender.people.length||!recipient.people.length)continue;
  const wantsFood=clamp(Math.floor(Number(d.donateFood)||0),0,25);
  const wantsWater=clamp(Math.floor(Number(d.donateWater)||0),0,25);
  if(!wantsFood&&!wantsWater)continue;
  if(!recipient.policy.acceptAid){
   record(s,'world',recipient.name+' rechazó la ayuda ofrecida por '+sender.name+'.','message');
   continue;
  }
  const food=Math.min(sender.resources.food,wantsFood);
  const water=Math.min(sender.resources.water,wantsWater);
  if(food>0||water>0)gifts.push({sender,recipient,food,water});
 }
 for(const gift of gifts){
  const {sender,recipient,food,water}=gift;
  sender.resources.food=round(Math.max(0,sender.resources.food-food));
  sender.resources.water=round(Math.max(0,sender.resources.water-water));
  recipient.resources.food=round(recipient.resources.food+food);
  recipient.resources.water=round(recipient.resources.water+water);
  sender.relationship=clamp(sender.relationship+2,-100,100);
  recipient.relationship=clamp(recipient.relationship+4,-100,100);
  record(s,'world',sender.name+' entregó ayuda humanitaria a '+recipient.name+': '+food+' alimentos y '+water+' agua. No se exigió nada a cambio.','good');
 }
 if(da.stance==='raid'||db.stance==='raid'){
   const raids=[[a,b,da],[b,a,db]];
   for(const [att,def,d] of raids){if(d.stance!=='raid'||att.people.length<2)continue;
    const defense=(def.policy.stance==='defend'?1.65:1)*(1+def.buildings.filter(v=>v.kind==='watchtower'&&v.progress===1).length*.4);
    const chance=clamp(.45+(att.people.length-def.people.length)*.025-.14*(defense-1),.13,.78);
    if(seedRand(s)<chance){let taken=Math.min(def.resources.food,8+Math.floor(seedRand(s)*8));def.resources.food=round(def.resources.food-taken);att.resources.food=round(att.resources.food+taken);record(s,'world',`${att.name} realizó una incursión y tomó ${taken} alimentos de ${def.name}.`,'danger');}
    else record(s,'world',`Una incursión de ${att.name} fue repelida por ${def.name}.`,'danger');
    att.relationship-=18;def.relationship-=22;
   }
 }
 a.relationship=clamp(a.relationship,-100,100);b.relationship=clamp(b.relationship,-100,100);
}

export function continuePolicy(c){
 const prior=c.lastDecision||c.policy||{};
 if(!prior.priority||!prior.build||!prior.stance)throw Error('No hay un plan anterior que mantener.');
 return {...prior,source:undefined,
  offerFood:0,offerWood:0,requestFood:0,requestWater:0,donateFood:0,donateWater:0,
  actions:[],message:'',developerNote:null,reason:'Mantener la estrategia anterior durante otras 6 horas.'};
}

export function advanceDay(s,decisions={},source='demo',options={}){
 const initialHour=Number(s.hour||0);
 const fraction=options.fraction??(initialHour>0?(24-initialHour)/24:1);
 const startDay=options.startDay??(initialHour===0);
 const finishDay=options.finishDay??true;
 if(!(fraction>0&&fraction<=1))throw Error('Fracción horaria inválida');
 if(s.civilizations.every(c=>c.people.length===0))return s;
 ensureBridge(s);
 const connectedAtTurnStart=hasContact(s);
 s.day++;
 s.hour=options.shiftHours?initialHour+options.shiftHours:24;
 // Weather is stochastic, shared, and may persist across several days.
 if(!s.climate)s.climate={remaining:0,type:''};
 if(!startDay){/* En los turnos intermedios persiste el clima del día. */}
 else if(s.climate.remaining>0){s.weather=s.climate.type;s.climate.remaining--;}
 else{
  const roll=seedRand(s);
  if(roll<.065){s.weather='Sequía';s.climate={type:s.weather,remaining:3+Math.floor(seedRand(s)*5)};record(s,'world','Comienza una sequía. Disminuyen las fuentes de agua y los rendimientos agrícolas.','danger');}
  else if(roll<.12){s.weather='Tormenta';s.climate={type:s.weather,remaining:1};record(s,'world','Una tormenta intensa amenaza los cultivos y las expediciones.','danger');}
  else s.weather=['Templado','Soleado','Nublado','Lluvioso'][Math.floor(seedRand(s)*4)];
 }
 for(const c of s.civilizations){
  ensureFauna(c,s.seed);
  const gov=ensureSociety(c);
  const base=defaultDecision(c,{...s,day:s.day-1});
  const council=gov.system==='council';
  const raw=council?citizenCouncilDecision(c,{...s,day:s.day-1},base):(decisions[c.id]||base);
  const d=cleanDecision(raw,c,{...s,day:s.day-1});c.policy=d;
  assignPeople(c,d.priority,d.laborPlan,d.restPlan);
  c.lastDecision={...d,day:s.day,source:council?'consejo':decisions[c.id]?source:'reglas'};
  if(!council&&decisions[c.id]&&d.developerNote){
   const note=submitDeveloperNote(s,c,d.developerNote);
   if(note)record(s,c.id,c.name+' envió una sugerencia al buzón del desarrollador: '+note.title+'.','info');
   else record(s,c.id,'El buzón del desarrollador llegó a su capacidad; exportá las sugerencias para conservarlas.','info');
  }
  if(c.people.length){
   record(s,c.id,`Decisión (${c.lastDecision.source}): ${d.reason}`,'decision');
   if(connectedAtTurnStart&&(d.requestFood||d.requestWater))record(s,c.id,`Petición de ayuda: necesita ${d.requestFood} alimentos y ${d.requestWater} agua. El otro gobierno podrá responder en el próximo turno.`,'message');
   prepareActions(s,c,BUILDINGS,(who,text,type)=>record(s,who,text,type));
   socialDay(s,c,()=>seedRand(s),(who,text,type)=>record(s,who,text,type),fraction);
   workDay(s,c,fraction,finishDay);
  }
 }
 advanceBridge(s,(who,text,type)=>record(s,who,text,type));
 if(connectedAtTurnStart)recordMessages(s,(who,text,type)=>record(s,who,text,type));
 interact(s);
 if(finishDay)autonomousMigration(s,()=>seedRand(s),(who,text,type)=>record(s,who,text,type),housing);
 s.events=s.events.slice(0,240);
 if(!finishDay)s.day--;
 s.hour=finishDay?0:initialHour+(options.shiftHours||6);
 return s;
}
export function advanceShift(s,decisions={},source='manual'){
 const hour=Number(s.hour||0);
 if(![0,6,12,18].includes(hour))throw Error('El reloj debe indicar 00, 06, 12 o 18 horas');
 return advanceDay(s,decisions,source,{fraction:.25,startDay:hour===0,finishDay:hour===18,shiftHours:6});
}
export function summaryForAI(s,id){
 const c=s.civilizations.find(c=>c.id===id);const other=s.civilizations.find(c=>c.id!==id);
 return {day:s.day+1,hour:Number(s.hour||0),period:'6 horas',weather:s.weather,messageCharacterLimit:MESSAGE_LIMIT,developerMailbox:{available:true,types:NOTE_TYPES,limits:NOTE_LIMITS,private:true,reviewReceipts:developerReceipts(s,id)},contactEnabled:hasContact(s),bridge:bridgeSummary(s),dialogue:dialogueSummary(s),own:{people:c.people.length,housing:housing(c),resources:c.resources,workers:c.allocation,labor:laborSummary(c),buildings:c.buildings.map((b,i)=>({buildingId:i+1,kind:b.kind,complete:b.progress===1,
  progressPercent:Math.round(b.progress*1000)/10,
  materialsReserved:b.startedDay!==undefined||b.progress<1,
  cost:BUILDINGS[b.kind]?.cost||null,
  startedDay:Number.isInteger(b.startedDay)?b.startedDay:null,
  prioritized:c.focusProjectId===i+1})),avgHealth:round(c.people.reduce((a,p)=>a+p.health,0)/(c.people.length||1)),avgHappiness:round(c.people.reduce((a,p)=>a+p.happiness,0)/(c.people.length||1)),relationship:c.relationship,settlement: settlementCapacity(c),actionOptions:actionSummary(c),lastPublicDecision:c.lastDecision?{priority:c.lastDecision.priority,build:c.lastDecision.build,stance:c.lastDecision.stance,civicPolicy:c.lastDecision.civicPolicy,reason:c.lastDecision.reason,objective:c.lastDecision.objective||''}:null,society:societySummary(c),fauna:animalSummary(c,s.seed),environment:environmentSummary(c),suppliesPerPerson:{foodDays:round(c.resources.food/Math.max(.87,c.people.length*.87)),waterDays:round(c.resources.water/Math.max(1.18,c.people.length*1.18))},previousDecisions:c.history.slice(-3)},other:hasContact(s)?{population:other.people.length,visibleBuildings:other.buildings.filter(b=>b.progress===1).map(b=>b.kind),lastPublicStance:other.policy.stance,lastPublicMessage:other.policy.message||null,lastPublicAidRequest:{food:other.lastDecision?.requestFood||0,water:other.lastDecision?.requestWater||0},lastPublicAidOffer:{food:other.lastDecision?.donateFood||0,water:other.lastDecision?.donateWater||0}}:null,allowed:{priority:ROLES.concat('build'),laborPlan:{roles:LABOR_ROLES,optional:true,resetWithNull:true},restPlan:{optional:true,workers:'0..500',null:'descanso automático'},build:Object.keys(BUILDINGS),stance:['isolation','cooperate','trade','defend','raid'],offerFood:'0..25',offerWood:'0..25',requestFood:'0..25',requestWater:'0..25',donateFood:'0..25',donateWater:'0..25',acceptAid:'boolean'}};
}
