/* CIVITAS — primitivas físicas combinables. Las IA eligen órdenes,
   los trabajadores y las reservas del mundo determinan qué se puede ejecutar.
   La imaginación estratégica no crea automáticamente tecnologías ni recursos. */
import {ensureEcology} from './ecology.js';

const TYPES=['construct','survey','harvest','ration','animal'];
const RESOURCES=['food','water','wood','stone'];
const KINDS=['farm','house','well','lumberyard','store','watchtower'];
const BIOMES=['valley','river','forest','hills','lagoon','frontier'];
export const ANIMAL_VERBS=['observe','feed','help','tend','hunt','capture','release','scare'];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const round=n=>Math.round(n*10)/10;
const validObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const num=(x,a,b,label)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<a||x>b)throw Error(label+' debe ser un número entre '+a+' y '+b);return x};
export const ACTION_TYPES=TYPES;
export const ACTION_EXAMPLES=[
 {type:'construct',kind:'farm'},
 {type:'survey'},
 {type:'harvest',resource:'water',zone:'river'},
 {type:'ration',food:0.8,water:0.9}
];
export function validateActions(raw){
 if(raw===undefined||raw===null)return [];
 if(!Array.isArray(raw))throw Error('Las acciones deben ser una lista JSON.');
 if(raw.length>4)throw Error('Máximo 4 acciones por turno.');
 return raw.map((item,i)=>{
  if(!validObj(item))throw Error('La acción '+(i+1)+' debe ser un objeto.');
  if(!TYPES.includes(item.type))throw Error('Acción no reconocida: '+String(item.type).slice(0,60));
  if(item.type==='animal'){
   if(typeof item.animalId!=='string'||!/^\w[\w-]{1,110}$/.test(item.animalId))throw Error('Se requiere un identificador de animal válido.');
   if(!ANIMAL_VERBS.includes(item.verb))throw Error('Interacción animal no reconocida.');
   return {type:'animal',animalId:item.animalId,verb:item.verb};
  }
  if(item.type==='construct'){
   if(!KINDS.includes(item.kind))throw Error('Construcción no permitida: '+String(item.kind).slice(0,60));
   return {type:'construct',kind:item.kind};
  }
  if(item.type==='survey')return {type:'survey'};
  if(item.type==='harvest'){
   if(!RESOURCES.includes(item.resource))throw Error('Recurso desconocido.');
   if(!BIOMES.includes(item.zone))throw Error('Zona desconocida.');
   return {type:'harvest',resource:item.resource,zone:item.zone};
  }
  const food=num(item.food??1,.5,1,'Ración de comida');
  const water=num(item.water??1,.5,1,'Ración de agua');
  return {type:'ration',food,water};
 });
}
export function prepareActions(s,c,buildings,log){
 const actions=validateActions(c.policy.actions||[]);
 c.ration={food:1,water:1};
 c.operations=[];c.animalOperations=[];
 c.hasExplicitConstruction=actions.some(a=>a.type==='construct');
 for(const action of actions){
  if(action.type==='survey'){
   c.policy.priority='explorer';
   log(c.id,'La administración asignó más exploradores a investigar el entorno.','decision');
  } else if(action.type==='ration'){
   c.ration={food:action.food,water:action.water};
   log(c.id,'Racionamiento: alimentos al '+Math.round(action.food*100)+'%, agua al '+Math.round(action.water*100)+'%.','decision');
  } else if(action.type==='animal'){
   c.animalOperations.push(action);
  } else if(action.type==='harvest'){
   c.operations.push(action);
  } else if(action.type==='construct'){
   const info=buildings[action.kind],r=c.resources;
   if(c.buildings.length>=24){log(c.id,'No se pudo construir: el asentamiento alcanzó su capacidad actual.','danger');continue;}
   const cost=info.cost;
   if(Object.entries(cost).some(([k,value])=>r[k]<value)){log(c.id,'No hay suficientes materiales para construir '+info.label.toLowerCase()+'.','danger');continue;}
   for(const [k,value] of Object.entries(cost))r[k]=round(Math.max(0,r[k]-value));
   const number=c.buildings.length;
   c.buildings.push({kind:action.kind,x:c.side*(14+Math.floor(number/4)*4.1),z:-8+(number%4)*5.1,progress:.15,startedDay:s.day,startedHour:Number(s.hour||0)});
   log(c.id,'Orden de construcción iniciada: '+info.label+'. Se reservaron los materiales reales.','build');
  }
 }
}
export function executeHarvest(c,workers,productive,fraction,log){
 let delivered=0;
 const rates={food:1.5,water:6.1,wood:3.1,stone:2.5};
 const roles={food:'farmer',water:'water',wood:'wood',stone:'stone'};
 const eco=ensureEcology(c);
 for(const action of c.operations||[]){
  const role=roles[action.resource];
  if((workers[role]||0)<1){log(c.id,'La recolección dirigida de '+action.resource+' no pudo hacerse: faltaron trabajadores disponibles.','danger');continue;}
  workers[role]--;
  const region=eco.zones.find(z=>z.id===action.zone);
  if(!region||!region.discovered){log(c.id,'No puede recolectar recursos en una zona todavía no explorada.','danger');continue;}
  const amount=round(Math.min(region.stock[action.resource]||0,rates[action.resource]*productive*fraction));
  if(amount<=0){log(c.id,'No quedan recursos de '+action.resource+' disponibles en '+region.name+'.','danger');continue;}
  region.stock[action.resource]=round(Math.max(0,region.stock[action.resource]-amount));
  c.resources[action.resource]=round((c.resources[action.resource]||0)+amount);
  delivered++;
  log(c.id,'Expedición de recolección: '+amount+' de '+action.resource+' obtenidos en '+region.name+'.','good');
 }
 c.operations=[];return delivered;
}
export function actionSummary(c){
 return {allowedTypes:TYPES,maxPerTurn:4,knownZones:ensureEcology(c).zones.filter(z=>z.discovered).map(z=>z.id),
 examples:ACTION_EXAMPLES.filter(a=>a.type!=='harvest'||ensureEcology(c).zones.find(z=>z.id===a.zone)?.discovered),
 ration:{min:0.5,max:1},animalVerbs:ANIMAL_VERBS,animalActionRequiresExplorer:true,workRequiresAvailableCitizens:true,resourceCostsAreReal:true};
}
