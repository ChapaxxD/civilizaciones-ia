/* CIVITAS — defensive validation for exported/imported simulation saves.
   Keep this schema tolerant of optional simulation modules so new mechanics do
   not invalidate otherwise valid games. Validation must never mutate the save. */
import {validateManualDecision} from './manual.js';

const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const finite=(value,min,max)=>typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max;
const string=(value,max=2000)=>typeof value==='string'&&value.length<=max;
const array=(value,max=20000)=>Array.isArray(value)&&value.length<=max;
const roles=new Set(['farmer','water','wood','stone','builder','explorer','rest','child']);
const buildings=new Set(['farm','house','well','lumberyard','store','watchtower']);
const priorities=new Set(['farmer','water','wood','stone','builder','explorer','food','build']);
const stances=new Set(['isolation','cooperate','trade','defend','raid']);
const factions=['openai','gemini'];
const resourceKeys=['food','water','wood','stone'];

function validPerson(person){
 return object(person)&&string(person.id,120)&&string(person.name,100)&&
  finite(person.age,0,150)&&finite(person.health,0,100)&&
  finite(person.hunger,0,100)&&finite(person.thirst,0,100)&&
  finite(person.fatigue??0,0,100)&&finite(person.happiness,0,100)&&
  roles.has(person.role)&&finite(person.x,-100000,100000)&&finite(person.z,-100000,100000);
}
function validCivilization(c,id){
 if(!object(c)||c.id!==id||!string(c.name,100)||![-1,1].includes(c.side))return false;
 if(!array(c.people,10000)||!c.people.every(validPerson))return false;
 if(!object(c.resources)||!resourceKeys.every(key=>finite(c.resources[key],0,1e9)))return false;
 if(!array(c.buildings,10000)||!c.buildings.every(b=>object(b)&&buildings.has(b.kind)&&
  finite(b.x,-100000,100000)&&finite(b.z,-100000,100000)&&finite(b.progress,0,1)))return false;
 if(!object(c.allocation)||!['farmer','water','wood','stone','builder','explorer'].every(key=>finite(c.allocation[key],0,10000)))return false;
 if(!object(c.policy)||!priorities.has(c.policy.priority)||!buildings.has(c.policy.build)||!stances.has(c.policy.stance))return false;
 if(!array(c.history,20000)||!c.history.every(h=>object(h)&&finite(h.day,0,1e7)&&finite(h.population,0,10000)))return false;
 if(!array(c.discoveries,20000)||!finite(c.deaths,0,1e9)||!finite(c.births,0,1e9)||!finite(c.relationship,-100,100))return false;
 if(c.lastDecision!==null&&c.lastDecision!==undefined&&!object(c.lastDecision))return false;
 if(c.laborHistory!==undefined&&!array(c.laborHistory,10000))return false;
 if(c.fauna!==undefined&&!array(c.fauna,20000))return false;
 if(c.buildings.some(b=>b.zone!==undefined&&!string(b.zone,100)))return false;
 return true;
}
function validManual(manual,state){
 if(manual===undefined||manual===null)return true;
 if(!object(manual)||!finite(manual.day,0,1e7)||!finite(manual.hour,0,23)||!object(manual.decisions))return false;
 for(const [id,decision] of Object.entries(manual.decisions)){
  if(!factions.includes(id))return false;
  try{validateManualDecision(decision);}catch{return false;}
 }
 return true;
}
export function isValidSaveState(state){
 if(!object(state)||state.version!==2||!finite(state.seed,0,4294967295)||
  !finite(state.rng,0,4294967295)||!finite(state.day,0,1e7)||
  !finite(state.hour??0,0,23)||!(state.contactDay===null||state.contactDay===undefined||finite(state.contactDay,0,1e7))||
  !finite(state.eventId,1,1e12)||!string(state.weather,100)||
  !['demo','api','manual'].includes(state.mode)||!array(state.civilizations,2)||state.civilizations.length!==2||
  !array(state.events,50000)||!state.events.every(e=>object(e)&&finite(e.day,0,1e7)&&
   finite(e.hour??0,0,23)&&string(e.who,100)&&string(e.text,4000)&&string(e.type,100)))return false;
 if(state.civilizations[0]?.id!=='openai'||state.civilizations[1]?.id!=='gemini')return false;
 if(!state.civilizations.every(c=>validCivilization(c,c.id)))return false;
 if(!validManual(state.manual,state))return false;
 if(state.developerInbox!==undefined&&!array(state.developerInbox,1000))return false;
 if(state.climate!==undefined&&(!object(state.climate)||!finite(state.climate.remaining,0,1e7)||!string(state.climate.type,100)))return false;
 return true;
}


export function loadInitialSave(raw,createWorld){
 if(raw===null)return {state:createWorld(),recovered:false,backup:null};
 try{const parsed=JSON.parse(raw);if(!isValidSaveState(parsed))throw Error('incompatible');return {state:parsed,recovered:false,backup:null};}
 catch{return {state:createWorld(),recovered:true,backup:raw};}
}
