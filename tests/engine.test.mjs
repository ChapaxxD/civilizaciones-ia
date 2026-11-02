import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceDay,cleanDecision,summaryForAI} from '../public/engine.js';
import {beginBridge,advanceBridge} from '../public/contact.js';
const toContact=s=>{s.mode='manual';beginBridge(s,s.civilizations[0],()=>{});s.civilizations[0].people[0].role='builder';advanceBridge(s,()=>{});advanceBridge(s,()=>{});};

test('comunidades idénticas al inicio y sin conocer al vecino',()=>{
 const s=createWorld(42); const [a,b]=s.civilizations;
 assert.equal(a.people.length,10);assert.equal(b.people.length,10);
 for(let i=0;i<10;i++){assert.equal(a.people[i].age,b.people[i].age);assert.equal(a.people[i].health,b.people[i].health);}
 assert.equal(summaryForAI(s,'openai').other,null);
 assert.equal(summaryForAI(s,'gemini').other,null);
});
test('prohíbe ataques, comercio y mensajes hasta completar el puente',()=>{
 const s=createWorld();const d=cleanDecision({priority:'wood',build:'farm',stance:'raid',offerFood:24,message:'Amenaza'},s.civilizations[0],s);
 assert.equal(d.stance,'isolation');assert.equal(d.offerFood,0);assert.equal(d.message,'');
 for(let i=0;i<20;i++)advanceDay(s,{openai:{stance:'raid',message:'hola'}});
 assert.equal(s.day,20);assert.equal(s.civilizations[0].policy.stance,'isolation');
 assert.equal(summaryForAI(s,'openai').other,null); // Ya no existe un día fijo de contacto.
});
test('sin supervivencia garantizada ni recursos negativos',()=>{
 const s=createWorld(91);for(let i=0;i<80;i++)advanceDay(s);
 assert.equal(s.day,80);
 for(const c of s.civilizations)for(const resource of Object.values(c.resources))assert.ok(resource>=0);
 assert.ok(s.civilizations.some(c=>c.buildings.length>2));
});
test('el trabajo se redistribuye según las decisiones',()=>{
 const x=createWorld(5),y=createWorld(5);
 advanceDay(x,{openai:{priority:'farmer'}});
 advanceDay(y,{openai:{priority:'water'}});
 assert.ok(x.civilizations[0].allocation.farmer>y.civilizations[0].allocation.farmer);
 assert.ok(y.civilizations[0].allocation.water>x.civilizations[0].allocation.water);
});
test('dos gobiernos pueden comunicarse tras el contacto',()=>{
 const s=createWorld();toContact(s);
 advanceDay(s,{openai:{priority:'farmer',build:'farm',stance:'trade',offerFood:5,message:'Ofrecemos alimentos'},gemini:{priority:'wood',build:'house',stance:'trade',offerWood:5,message:'Aceptamos un intercambio'}},'api');
 assert.equal(s.day,1);
 assert.equal(s.civilizations[0].lastDecision.message,'Ofrecemos alimentos');
 assert.equal(summaryForAI(s,'gemini').other.lastPublicMessage,'Ofrecemos alimentos');
 assert.ok(s.events.some(e=>e.text.includes('Intercambio')));
});
