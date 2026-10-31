import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift,summaryForAI} from '../public/engine.js';
import {ensureFauna,faunaStep,animalSummary} from '../public/fauna.js';
import {validateActions} from '../public/actions.js';
const no=()=>{},rnd=n=>()=>n;
const decision=(actions=[])=>({priority:'explorer',build:'farm',stance:'isolation',reason:'Evaluar la fauna local',actions});
test('animales simétricos pero de identidad independiente',()=>{
 const s=createWorld(90),[a,b]=s.civilizations;
 assert.ok(a.fauna.length>=9);assert.deepEqual(a.fauna.map(x=>x.species),b.fauna.map(x=>x.species));
 assert.ok(a.fauna.every(x=>x.id.startsWith('openai-')));
});
test('migración de una partida anterior mantiene ciudadanos edificios y recursos',()=>{
 const s=createWorld(91),c=s.civilizations[0];s.day=6;s.hour=12;
 delete c.fauna;delete c.faunaSerial;
 const old=JSON.parse(JSON.stringify(c)),all=ensureFauna(c,s.seed);
 assert.ok(all.length);assert.deepEqual(c.people,old.people);
 assert.deepEqual(c.buildings,old.buildings);assert.deepEqual(c.resources,old.resources);
 assert.equal(ensureFauna(c,s.seed)[0].id,all[0].id);
 assert.equal(s.day,6);assert.equal(s.hour,12);
});
test('no filtra lobos de zonas sin explorar ni datos del vecino',()=>{
 const s=createWorld(92),d=summaryForAI(s,'openai');
 assert.equal(d.other,null);
 assert.ok(d.own.fauna.individuals.some(a=>a.species==='goat'));
 assert.ok(!d.own.fauna.individuals.some(a=>a.species==='wolf'));
 assert.ok(d.own.fauna.individuals.every(a=>['valley','river'].includes(a.zone)));
});
test('ayudar a una cabra puede curarla, cuesta recursos y no la domestica automáticamente',()=>{
 const s=createWorld(93),c=s.civilizations[0],a=c.fauna.find(a=>a.species==='goat');
 a.health=23;a.injured=true;const food=c.resources.food,water=c.resources.water;
 c.animalOperations=[{type:'animal',animalId:a.id,verb:'help'}];
 faunaStep(s,c,{explorer:1},rnd(.99),no,.25);
 assert.ok(a.health>23);assert.ok(a.trust>0);
 assert.ok(c.resources.food<food&&c.resources.water<water);
 assert.equal(a.status,'wild');
});
test('un lobo herido puede atacar a quien lo ayuda',()=>{
 const s=createWorld(94),c=s.civilizations[0],wolf=c.fauna.find(a=>a.species==='wolf');
 c.ecology.zones.find(z=>z.id===wolf.zone).discovered=true;
 wolf.health=29;wolf.injured=true;wolf.fear=100;c.people[0].role='explorer';
 const health=c.people[0].health;
 c.animalOperations=[{type:'animal',animalId:wolf.id,verb:'help'}];
 faunaStep(s,c,{explorer:1},rnd(0),no,.25);
 assert.ok(c.people[0].health<health);assert.equal(wolf.status,'wild');assert.equal(wolf.trust,0);
});
test('no hay interacción sin exploradores ni con biomas secretos',()=>{
 const s=createWorld(95),c=s.civilizations[0],goat=c.fauna.find(a=>a.species==='goat');
 const food=c.resources.food;
 c.animalOperations=[{type:'animal',animalId:goat.id,verb:'feed'}];
 faunaStep(s,c,{explorer:0},rnd(.8),no,.25);
 assert.equal(c.resources.food,food);
 const wolf=c.fauna.find(a=>a.species==='wolf');
 c.animalOperations=[{type:'animal',animalId:wolf.id,verb:'help'}];
 faunaStep(s,c,{explorer:1},rnd(.8),no,.25);
 assert.equal(wolf.trust,0);
});
test('captura, libertad y caza producen consecuencias reales',()=>{
 const s=createWorld(96),c=s.civilizations[0],goat=c.fauna.find(a=>a.species==='goat');
 c.animalOperations=[{type:'animal',animalId:goat.id,verb:'capture'}];
 faunaStep(s,c,{explorer:1},rnd(0),no,.25);
 assert.equal(goat.status,'captive');
 c.animalOperations=[{type:'animal',animalId:goat.id,verb:'release'}];
 faunaStep(s,c,{explorer:1},rnd(.99),no,.25);
 assert.equal(goat.status,'wild');
 const rabbit=c.fauna.find(a=>a.species==='rabbit'),before=c.resources.food;
 c.animalOperations=[{type:'animal',animalId:rabbit.id,verb:'hunt'}];
 faunaStep(s,c,{explorer:1},rnd(0),no,.25);
 assert.equal(rabbit.health,0);assert.ok(c.resources.food>before);
});
test('validación rechaza animales inventados y acciones inexistentes',()=>{
 assert.throws(()=>validateActions([{type:'animal',animalId:'??',verb:'help'}]),/identificador/);
 assert.throws(()=>validateActions([{type:'animal',animalId:'openai-animal-valley-goat-0',verb:'befriend'}]),/reconocida/);
 assert.deepEqual(validateActions([{type:'animal',animalId:'openai-animal-valley-goat-0',verb:'observe'}]),[{type:'animal',animalId:'openai-animal-valley-goat-0',verb:'observe'}]);
});
test('la fauna existente causa peligros: no hay lobos fantasma',()=>{
 const s=createWorld(97),c=s.civilizations[0];c.ecology.zones.find(z=>z.id==='forest').discovered=true;
 c.people[0].role='explorer';const health=c.people[0].health;
 faunaStep(s,c,{explorer:1},rnd(0),no,1);
 assert.ok(c.people[0].health<health);
 assert.ok(c.ecology.attacks>0);
});
test('una pareja adulta puede tener cría, no ocurre en cualquier condición',()=>{
 const s=createWorld(98),c=s.civilizations[0],mother=c.fauna.find(a=>a.species==='goat');
 mother.age=450;mother.sex='female';mother.health=95;mother.hunger=5;mother.thirst=5;
 c.fauna.push({...mother,id:'openai-animal-test-male',sex:'male',history:[]});
 const before=c.fauna.length;
 faunaStep(s,c,{explorer:0},rnd(0),no,1);
 assert.ok(c.fauna.length>before);
 assert.equal(c.fauna.at(-1).age,0);
});
test('la fauna sobrevive a serialización y avanza solo seis horas',()=>{
 const s=createWorld(99),c=s.civilizations[0],a=c.fauna[0],before=a.age;
 advanceShift(s,{openai:decision(),gemini:decision()},'manual');
 assert.ok(a.age>before&&a.age<before+1);
 const restored=JSON.parse(JSON.stringify(s));
 assert.equal(restored.civilizations[0].fauna[0].id,a.id);
 assert.equal(s.day,0);assert.equal(s.hour,6);
});
