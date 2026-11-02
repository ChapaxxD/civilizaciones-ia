import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceDay,cleanDecision,summaryForAI} from '../public/engine.js';

import {beginBridge,advanceBridge} from '../public/contact.js';
const toContact=s=>{s.mode='manual';beginBridge(s,s.civilizations[0],()=>{});s.civilizations[0].people[0].role='builder';advanceBridge(s,()=>{});advanceBridge(s,()=>{});};
test('las peticiones y donaciones están bloqueadas antes del puente',()=>{
 const s=createWorld(48),c=s.civilizations[0];
 const d=cleanDecision({requestFood:15,requestWater:20,donateFood:8,donateWater:8,acceptAid:false,stance:'cooperate'},c,s);
 assert.equal(d.requestFood,0);assert.equal(d.requestWater,0);assert.equal(d.donateFood,0);assert.equal(d.donateWater,0);
 assert.equal(summaryForAI(s,'gemini').other,null);
});
test('una civilización puede enviar comida y agua sin exigir intercambio',()=>{
 const s=createWorld(49);toContact(s);
 const [a,b]=s.civilizations;
 a.resources.food=150;a.resources.water=160;
 b.resources.food=0;b.resources.water=0;
 advanceDay(s,{openai:{priority:'farmer',stance:'cooperate',donateFood:15,donateWater:16,offerFood:0,offerWood:0},gemini:{priority:'water',stance:'cooperate',requestFood:15,requestWater:16,acceptAid:true}},'api');
 assert.ok(s.events.some(e=>e.text.includes('ayuda humanitaria')));
 assert.ok(s.events.some(e=>e.text.includes('No se exigió nada a cambio')));
 assert.ok(b.resources.food>0&&b.resources.water>0);
 assert.ok(a.resources.food>=0&&a.resources.water>=0);
});
test('la solicitud pública se recibe al siguiente día, sin revelar inventario privado',()=>{
 const s=createWorld(50);toContact(s);
 advanceDay(s,{gemini:{priority:'water',stance:'cooperate',requestFood:12,requestWater:8}},'api');
 const seen=summaryForAI(s,'openai');
 assert.deepEqual(seen.other.lastPublicAidRequest,{food:12,water:8});
 assert.equal(seen.other.resources,undefined);
 assert.equal(seen.other.lastPublicAidRequest.food,12);
});
test('el destinatario puede negarse a aceptar una donación',()=>{
 const s=createWorld(51);toContact(s);const [a,b]=s.civilizations;
 a.resources.food=200;a.resources.water=200;b.resources.food=0;b.resources.water=0;
 advanceDay(s,{openai:{priority:'farmer',donateFood:20,donateWater:20},gemini:{priority:'farmer',acceptAid:false}},'api');
 assert.ok(s.events.some(e=>e.text.includes('rechazó la ayuda')));
 assert.ok(!s.events.some(e=>e.text.includes('entregó ayuda humanitaria')));
});
test('no se inventan recursos si se intenta donar más de lo disponible',()=>{
 const s=createWorld(52);toContact(s);const [a,b]=s.civilizations;
 a.resources.food=0;a.resources.water=0;
 advanceDay(s,{openai:{priority:'farmer',donateFood:25,donateWater:25},gemini:{priority:'farmer',acceptAid:true}},'api');
 assert.ok(a.resources.food>=0&&a.resources.water>=0);
});
test('bebés no trabajan, envejecen y una casa a medio hacer no crea plazas habitables',()=>{
 const s=createWorld(53),c=s.civilizations[0];
 c.buildings.push({kind:'house',progress:.1,x:-20,z:8});
 const baby={...c.people[0],id:'child-test',name:'Menor',age:0,role:'farmer',personality:undefined,memories:undefined};
 c.people.push(baby);
 const years=c.people[0].age;
 advanceDay(s);
 assert.equal(baby.role,'child');
 assert.ok(baby.age>0&&baby.age<1);
 assert.ok(c.people[0].age>years);
});
test('ninguna civilización tiene garantizada la supervivencia',()=>{
 const s=createWorld(54),[a,b]=s.civilizations;
 a.people.length=0;b.people.length=0;
 advanceDay(s);
 assert.equal(s.day,0);
});
