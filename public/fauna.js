/* CIVITAS fauna: persistent individual animals, independent natural cycles and
   contingent citizen interactions. Identical laws for both societies.
   All randomness is supplied by the world PRNG; spawning/migration never draws RNG. */
import {ensureEcology} from './ecology.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const round=v=>Math.round(v*10)/10;
export const SPECIES={
 goat:{label:'Cabra',diet:'herbivore',maturity:240,life:4600,breeding:.013,food:3.1,risk:.05,tame:.48},
 rabbit:{label:'Conejo',diet:'herbivore',maturity:120,life:2200,breeding:.022,food:1.1,risk:.02,tame:.36},
 deer:{label:'Ciervo',diet:'herbivore',maturity:380,life:5400,breeding:.007,food:6,risk:.11,tame:.19},
 wolf:{label:'Lobo',diet:'carnivore',maturity:440,life:4300,breeding:.006,food:3.8,risk:.40,tame:.09}
};
const FOUNDERS={valley:['goat','rabbit','goat','rabbit'],river:['rabbit','rabbit'],forest:['wolf','deer','wolf','deer','rabbit','rabbit'],hills:['goat','goat'],lagoon:['goat','deer','goat','deer'],frontier:['wolf','goat','wolf','goat','deer','deer']};
const hash=(text)=>{let h=2166136261;for(const ch of String(text))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;};
function founder(c,zone,species,index,seed){
 const bits=hash(seed+':'+zone.id+':'+species+':'+index),side=c.side;
 return {id:c.id+'-animal-'+zone.id+'-'+species+'-'+index,species,zone:zone.id,
  sex:index%2?'male':'female',age:160+bits%750,health:75+bits%26,
  hunger:8+bits%15,thirst:8+bits%16,fear:35+bits%40,trust:0,
  status:'wild',state:'foraging',injured:bits%13===0,partner:null,
  x:Math.max(9,Math.min(62,zone.x+((bits%7)-3)*.68)),z:clamp(zone.z+((bits%11)-5)*.62,-32,32),
  birthCounter:0,history:[]};
}
export function ensureFauna(c,seed=34791){
 const eco=ensureEcology(c);
 if(Array.isArray(c.fauna)){
  if(!Number.isInteger(c.faunaSerial))c.faunaSerial=c.fauna.length+1;
  return c.fauna;
 }
 c.fauna=[];
 for(const zone of eco.zones){
  const perSpecies={};for(const species of FOUNDERS[zone.id]||[]){const i=perSpecies[species]||0;perSpecies[species]=i+1;c.fauna.push(founder(c,zone,species,i,seed));}
 }
 c.faunaSerial=c.fauna.length+1;
 return c.fauna;
}
export const discoveredAnimals=(c,seed)=>ensureFauna(c,seed).filter(a=>
 a.health>0&&(a.status!=='wild'||ensureEcology(c).zones.some(z=>z.id===a.zone&&z.discovered)));
export function animalSummary(c,seed){
 const all=discoveredAnimals(c,seed),total=ensureFauna(c,seed);
 return {known:all.length,wild:all.filter(a=>a.status==='wild').length,captive:all.filter(a=>a.status==='captive').length,
  accustomed:all.filter(a=>a.status==='accustomed').length,injured:all.filter(a=>a.injured||a.health<55).length,
  individuals:all.slice(0,28).map(a=>({id:a.id,species:a.species,zone:a.zone,status:a.status,
   health:round(a.health),trust:round(a.trust),fear:round(a.fear),ageDays:round(a.age),injured:!!a.injured,state:a.state})),
  totalInWorld:all.length};
}
const memory=(a,note)=>{if(!Array.isArray(a.history))a.history=[];a.history.push(note);if(a.history.length>4)a.history.shift();};
function wildInteraction(s,c,a,verb,rng,log,actor=null){
 const spec=SPECIES[a.species];
 const people=c.people.filter(p=>p.health>15&&p.age>=16&&p.role==='explorer'&&!p.refusesWork);
 if(!people.length){log(c.id,'No se pudo '+verb+' al animal: no hay exploradores disponibles.','danger');return false;}
 if(a.health<=0){log(c.id,'Ese animal ya murió.','danger');return false;}
 const citizen=actor||people[Math.floor(rng()*people.length)];
 const risk=spec.risk*(1+a.fear/100)*(a.injured?1.25:1);
 if(verb==='observe'){
  a.fear=clamp(round(a.fear+(rng()-.6)*8),0,100);
  a.state='alert';
  log(c.id,citizen.name+' observó a un '+spec.label.toLowerCase()+' en '+a.zone+' sin intervenir.','info');
  return true;
 }
 if(verb==='scare'){
  a.fear=clamp(a.fear+17+rng()*15,0,100);a.state='fleeing';
  a.trust=clamp(a.trust-8,0,100);
  log(c.id,citizen.name+' ahuyentó a un '+spec.label.toLowerCase()+'.','info');return true;
 }
 if(verb==='release'){
  if(a.status==='wild'){log(c.id,'El animal ya está libre.','info');return false;}
  a.status='wild';a.state='fleeing';a.fear=clamp(a.fear+15,0,100);
  log(c.id,citizen.name+' liberó a un '+spec.label.toLowerCase()+'.','good');return true;
 }
 if(verb==='feed'||verb==='help'||verb==='tend'){
  const cost=verb==='help'?{food:1.2,water:1.1}:{food:.8,water:.6};
  if(c.resources.food<cost.food||c.resources.water<cost.water){
   log(c.id,'No hay suficientes alimentos y agua para atender a este animal.','danger');return false;
  }
  c.resources.food=round(c.resources.food-cost.food);c.resources.water=round(c.resources.water-cost.water);
  const hostile=rng()<risk*(a.status==='wild'?.32:.08);
  if(hostile){
   const harm=round(4+rng()*13);
   citizen.health=clamp(citizen.health-harm,0,100);a.fear=clamp(a.fear+12,0,100);
   a.trust=clamp(a.trust-5,0,100);
   log(c.id,'El '+spec.label.toLowerCase()+' reaccionó con miedo e hirió a '+citizen.name+' ('+harm+' de daño).','danger');
   return true;
  }
  const help=verb==='help'?15:verb==='tend'?11:3;
  const healed=clamp(a.health+help*(.5+rng()),0,100);
  a.health=round(healed);a.injured=a.health<55;
  const gain=(4+rng()*9)*(verb==='help'?1.5:1);
  a.trust=round(clamp(a.trust+gain,0,100));a.fear=round(clamp(a.fear-(4+rng()*12),0,100));
  a.hunger=clamp(a.hunger-18,0,100);a.thirst=clamp(a.thirst-15,0,100);
  a.state='recovering';
  memory(a,'Recibió '+(verb==='help'?'ayuda':'alimento')+' de '+citizen.name);
  log(c.id,citizen.name+' atendió a un '+spec.label.toLowerCase()+'. Salud '+Math.round(a.health)+'%, confianza '+Math.round(a.trust)+'%.','good');
  return true;
 }
 if(verb==='hunt'){
  if(a.status!=='wild'){log(c.id,'Para aprovechar animales bajo cuidado hay que desarrollar una mecánica ganadera específica.','danger');return false;}
  const success=rng()<clamp(.54-citizen.fatigue/320+(a.health<45?.12:0)-spec.risk*.12,.18,.8);
  if(success){
   a.health=0;a.state='dead';
   c.resources.food=round(Math.min(999,c.resources.food+spec.food));
   log(c.id,citizen.name+' cazó un '+spec.label.toLowerCase()+' y obtuvo '+spec.food+' alimentos.','good');
  }else{
   a.fear=clamp(a.fear+26,0,100);a.state='fleeing';
   if(rng()<risk*.6){citizen.health=clamp(citizen.health-10,0,100);log(c.id,'Falló la cacería: '+citizen.name+' resultó herido.','danger');}
   else log(c.id,'El '+spec.label.toLowerCase()+' escapó de la cacería.','info');
  }
  return true;
 }
 if(verb==='capture'){
  if(a.status!=='wild'){log(c.id,'El animal ya está bajo cuidado humano.','info');return false;}
  if(c.resources.food<1){log(c.id,'Faltan alimentos para intentar una captura responsable.','danger');return false;}
  c.resources.food=round(c.resources.food-1);
  const chance=clamp(spec.tame*.65+a.trust/210-a.fear/350+(a.health<40?.13:0),.025,.82);
  if(rng()<chance){
   a.status='captive';a.zone='valley';a.x=21+(rng()-.5)*4;a.z=6+(rng()-.5)*5;
   a.state='captive';a.fear=clamp(a.fear+10,0,100);
   log(c.id,citizen.name+' capturó un '+spec.label.toLowerCase()+'. Sigue siendo un animal no domesticado.','good');
  }else{
   a.fear=clamp(a.fear+21,0,100);a.trust=clamp(a.trust-8,0,100);a.state='fleeing';
   if(rng()<risk){citizen.health=clamp(citizen.health-9,0,100);log(c.id,'La captura falló y '+citizen.name+' resultó herido.','danger');}
   else log(c.id,'La captura no tuvo éxito y el animal escapó.','info');
  }
  return true;
 }
 return false;
}
export function faunaStep(s,c,workers,rng,log,fraction=1){
 const animals=ensureFauna(c,s.seed),eco=ensureEcology(c);
 let spare=Math.max(0,workers.explorer||0);
 // Direct actions are only attempts, never guaranteed outcomes.
 const targeted=new Set();
 for(const action of c.animalOperations||[]){
  if(spare<1){log(c.id,'No quedan exploradores disponibles para interactuar con animales.','danger');break;}
  const animal=animals.find(a=>a.id===action.animalId);
  if(!animal||animal.health<=0){log(c.id,'Animal inexistente o fallecido; no se ejecutó la orden.','danger');continue;}
  if(targeted.has(animal.id)){log(c.id,'Un animal solo puede recibir una orden directa por turno.','info');continue;}
  targeted.add(animal.id);
  if(animal.status==='wild'&&!eco.zones.find(z=>z.id===animal.zone)?.discovered){
   log(c.id,'No se puede intervenir sobre un animal de un territorio desconocido.','danger');continue;
  }
  spare--;
  const result=wildInteraction(s,c,animal,action.verb,rng,log);
  if(result)workers.explorer=Math.max(0,workers.explorer-1);
 }
 c.animalOperations=[];
 const rain=s.weather==='Lluvioso',drought=s.weather==='Sequía';
 for(const a of [...animals]){
  if(a.health<=0)continue;
  const spec=SPECIES[a.species];if(!spec)continue;
  const z=eco.zones.find(z=>z.id===a.zone);
  a.age=round(a.age+fraction);a.hunger=round(clamp(a.hunger+(a.status==='wild'?4:6)*fraction,0,100));
  a.thirst=round(clamp(a.thirst+(drought?8:5)*fraction,0,100));
  if(a.status==='wild'&&z){
   const food=Math.min(z.stock.food, (spec.diet==='herbivore'? .22:.07)*fraction);
   const water=Math.min(z.stock.water,.28*fraction);
   z.stock.food=round(Math.max(0,z.stock.food-food));z.stock.water=round(Math.max(0,z.stock.water-water));
   a.hunger=round(clamp(a.hunger-food*25,0,100));
   a.thirst=round(clamp(a.thirst-water*22,0,100));
   a.x=round(clamp(a.x+(rng()-.5)*fraction*1.4,z.x-7,z.x+7));
   a.z=round(clamp(a.z+(rng()-.5)*fraction*1.4,z.z-7,z.z+7));
  }else{
   // Captivity consumes real settlement food and water, never conjures feed.
   const food=Math.min(c.resources.food,.26*fraction),water=Math.min(c.resources.water,.33*fraction);
   c.resources.food=round(Math.max(0,c.resources.food-food));
   c.resources.water=round(Math.max(0,c.resources.water-water));
   a.hunger=round(clamp(a.hunger-food*25,0,100));a.thirst=round(clamp(a.thirst-water*24,0,100));
   a.fear=round(clamp(a.fear-(rng()<.35?1:0)*fraction,0,100));
   if(a.status==='captive'&&a.trust>75&&a.fear<29&&rng()<.04*fraction){
    a.status='accustomed';a.state='calm';
    log(c.id,'Un '+spec.label.toLowerCase()+' se acostumbró gradualmente a la presencia humana. Esto no domestica su especie.','good');
   }
  }
  if(a.hunger>68||a.thirst>68)a.health=round(clamp(a.health-((a.hunger-65)*.11+(a.thirst-65)*.13)*fraction,0,100));
  else if(a.health<100)a.health=round(clamp(a.health+(.34+(rain?.12:0))*fraction,0,100));
  a.injured=a.health<55;
  if(a.age>=spec.life){a.health=0;a.state='dead';log(c.id,'Un '+spec.label.toLowerCase()+' murió por causas naturales.','info');}
  else if(a.health<=0){a.state='dead';log(c.id,'Un '+spec.label.toLowerCase()+' murió en '+a.zone+'.','info');}
  else if(a.status==='wild'&&a.state!=='fleeing'&&a.state!=='recovering')a.state=a.hunger>50?'foraging':'roaming';
 }
 // Predators have individual identity; no phantom attacks from abstract biome probability.
 const active=animals.filter(a=>a.health>20);
 const wolves=active.filter(a=>a.species==='wolf'&&a.status==='wild'&&eco.zones.some(z=>z.id===a.zone&&z.discovered));
 if(wolves.length){
  const workersOut=c.people.filter(p=>['explorer','wood'].includes(p.role)&&p.health>5);
  const towers=c.buildings.filter(b=>b.kind==='watchtower'&&b.progress>=1).length;
  const risk=clamp(.012*wolves.length*workersOut.length/(1+towers*.8)*fraction,0,.17);
  if(workersOut.length&&rng()<risk){
   const wolf=wolves[Math.floor(rng()*wolves.length)],victim=workersOut[Math.floor(rng()*workersOut.length)];
   const injury=round(6+rng()*19);
   victim.health=clamp(victim.health-injury,0,100);wolf.state='alert';wolf.fear=clamp(wolf.fear+15,0,100);
   eco.attacks=(eco.attacks||0)+1;
   log(c.id,'Un lobo ('+wolf.id+') hirió a '+victim.name+' durante una expedición ('+injury+' de daño).','danger');
  }
 }
 // A citizen can act on their own, even if the governing IA gave no animal order.
 // Personality and scarcity alter choices; encounters remain stochastic and may fail.
 const independent=c.people.filter(p=>p.role==='explorer'&&p.age>=16&&p.health>25&&!p.refusesWork);
 if(independent.length&&workers.explorer>0&&rng()<Math.min(.12,.018*independent.length*fraction)){
  const actor=independent[Math.floor(rng()*independent.length)];
  const nearby=animals.filter(a=>a.health>0&&a.status==='wild'&&eco.zones.some(z=>z.id===a.zone&&z.discovered));
  if(nearby.length){
   const a=nearby[Math.floor(rng()*nearby.length)];
   const empathy=actor.personality?.empathy??.45;
   const courage=actor.personality?.risk??.4;
   const verb=a.injured&&empathy>.67?'help':
    actor.hunger>65&&empathy<.52?'hunt':
    courage<.28&&a.species==='wolf'?'scare':
    empathy>.72&&c.resources.food>12?'feed':'observe';
   const result=wildInteraction(s,c,a,verb,rng,log,actor);
   if(result){
    workers.explorer=Math.max(0,workers.explorer-1);
    if(!Array.isArray(actor.memories))actor.memories=[];
    actor.memories.push('Encontré un '+SPECIES[a.species].label.toLowerCase()+' y decidí '+verb+' por iniciativa propia.');
    if(actor.memories.length>5)actor.memories.shift();
   }
  }
 }
 // Births require a mature male and female in the same zone, capacity and stochastic conditions.
 if(animals.filter(a=>a.health>0).length<38+Math.max(0,eco.zones.length-6)*3){
  for(const mother of [...active].filter(a=>a.sex==='female'&&a.health>75)){
   const spec=SPECIES[mother.species];
   if(mother.age<spec.maturity||mother.hunger>42||mother.thirst>42)continue;
   const mate=active.some(a=>a!==mother&&a.species===mother.species&&a.sex==='male'&&a.age>=spec.maturity&&a.zone===mother.zone&&a.status===mother.status);
   if(!mate||rng()>=spec.breeding*fraction)continue;
   const serial=c.faunaSerial++,id=c.id+'-animal-born-'+serial;
   animals.push({...mother,id,age:0,sex:rng()<.5?'female':'male',health:85,hunger:6,thirst:7,
    fear:mother.fear,trust:mother.trust*.4,injured:false,state:'young',
    x:clamp(mother.x+(rng()-.5)*1.5,-999999,999999),z:clamp(mother.z+(rng()-.5)*1.5,-999999,999999),history:[],birthCounter:0});
   log(c.id,'Nació una cría de '+spec.label.toLowerCase()+' en '+mother.zone+'.','good');
   if(animals.filter(a=>a.health>0).length>=38+Math.max(0,eco.zones.length-6)*3)break;
  }
 }
}

/* New fauna belongs to a discovered sector; no creature is spawned merely
   because the visual renderer looked at an undiscovered region. */
export function introduceSectorFauna(c,zone,seed){
 if(!zone.procedural)return [];
 const fauna=ensureFauna(c,seed),species={
  forest:['deer','rabbit','wolf'],hills:['goat'],wetland:['rabbit','deer'],
  prairie:['goat','rabbit'],badlands:[],valley:['goat','rabbit'],scarce:[]
 }[zone.kind]||[];
 const born=[];
 for(const [i,kind] of species.entries()){
  if(zone.stock.food<4||zone.stock.water<2)continue;
  const id=c.id+'-animal-'+zone.id+'-'+kind+'-'+i;
  if(fauna.some(a=>a.id===id))continue;
  const a=founder(c,zone,kind,i,seed);
  a.id=id;a.x=zone.x+(i-1)*2;a.z=zone.z+(i-1)*2;
  fauna.push(a);born.push(a);
 }
 return born;
}
