const finite=(value,min,max)=>Number.isFinite(value)&&value>=min&&value<=max;
const text=(value,max=500)=>typeof value==='string'&&value.length<=max;
const array=(value,max)=>Array.isArray(value)&&value.length<=max;
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const keys=['food','water','wood','stone'];
const roles=['farmer','water','wood','stone','builder','explorer'];
const buildings=['farm','house','well','lumberyard','store','watchtower'];
const stances=['isolation','cooperate','trade','defend','raid'];
const priorities=[...roles,'food','build'];

function validPerson(p){
 return object(p)&&text(p.id,100)&&text(p.name,80)&&
  finite(p.age,0,150)&&finite(p.health,0,100)&&finite(p.hunger,0,100)&&
  finite(p.thirst,0,100)&&finite(p.fatigue,0,100)&&finite(p.happiness,0,100)&&
  roles.includes(p.role)&&finite(p.x,-100,100)&&finite(p.z,-100,100);
}
function validCivilization(c,id){
 if(!object(c)||c.id!==id||!text(c.name,100)||![-1,1].includes(c.side))return false;
 if(!array(c.people,1500)||!c.people.every(validPerson))return false;
 if(!object(c.resources)||!keys.every(k=>finite(c.resources[k],0,10000)))return false;
 if(!array(c.buildings,24)||!c.buildings.every(b=>object(b)&&buildings.includes(b.kind)&&finite(b.x,-100,100)&&finite(b.z,-100,100)&&finite(b.progress,0,1)))return false;
 if(!object(c.allocation)||!roles.every(k=>finite(c.allocation[k],0,1500)))return false;
 if(!object(c.policy)||!priorities.includes(c.policy.priority)||!buildings.includes(c.policy.build)||!stances.includes(c.policy.stance))return false;
 if(!array(c.history,180)||!c.history.every(h=>object(h)&&finite(h.day,0,20000)&&finite(h.population,0,1500)))return false;
 if(!array(c.discoveries,100)||!finite(c.deaths,0,10000000)||!finite(c.births,0,10000000)||!finite(c.relationship,-100,100))return false;
 if(c.lastDecision!==null&&c.lastDecision!==undefined&&(!object(c.lastDecision)||!text(c.lastDecision.reason,500)))return false;
 if(c.ecology!==undefined){
  const e=c.ecology;
  if(!object(e)||!finite(e.search,0,100000)||!finite(e.soil,0,100)||!finite(e.attacks,0,100000)||!array(e.zones,20))return false;
  if(!e.zones.every(z=>object(z)&&text(z.id,60)&&typeof z.discovered==='boolean'&&object(z.stock)&&object(z.max)&&object(z.renew)&&keys.concat('food').every(k=>finite(z.stock[k],0,100000)&&finite(z.max[k],0,100000)&&finite(z.renew[k],0,1000))))return false;
 }
 return true;
}
export function isValidSaveState(s){
 if(!object(s)||s.version!==2||!finite(s.seed,0,4294967295)||!finite(s.rng,0,4294967295)||
  !finite(s.day,0,20000)||!finite(s.contactDay,1,20000)||!finite(s.eventId,1,100000000)||
  !text(s.weather,40)||!['demo','api'].includes(s.mode)||!array(s.civilizations,2)||s.civilizations.length!==2||
  !array(s.events,240)||!s.events.every(e=>object(e)&&finite(e.day,0,20000)&&text(e.who,40)&&text(e.text,1000)&&text(e.type,40)))return false;
 const ids=s.civilizations.map(c=>c?.id);
 if(ids[0]!=='openai'||ids[1]!=='gemini')return false;
 if(!s.civilizations.every(c=>validCivilization(c,c.id)))return false;
 if(s.climate!==undefined&&(!object(s.climate)||!finite(s.climate.remaining,0,100)||!text(s.climate.type,40)))return false;
 return true;
}
