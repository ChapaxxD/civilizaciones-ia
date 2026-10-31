import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceDay,summaryForAI} from '../public/engine.js';
import {BIOMES,ensureEcology,knownStock,takeNatural,environmentDay,environmentSummary} from '../public/ecology.js';

test('cada civilización empieza con las mismas reservas naturales finitas',()=>{
 const s=createWorld(9),[a,b]=s.civilizations;
 assert.deepEqual(a.ecology,b.ecology);
 assert.equal(environmentSummary(a).zonesDiscovered,2);
 assert.equal(summaryForAI(s,'openai').other,null);
});

test('la piedra se agota y no reaparece mágicamente',()=>{
 const c=createWorld().civilizations[0];
 const initial=knownStock(c,'stone');
 assert.ok(initial>0);
 assert.equal(takeNatural(c,'stone',1e6),initial);
 assert.equal(knownStock(c,'stone'),0);
 environmentDay({day:1,weather:'Lluvioso'},c,{farmer:0,water:0,wood:0,stone:0,builder:0,explorer:0},1,{farms:0,wells:0,yards:0},()=>.7,()=>{});
 assert.equal(knownStock(c,'stone'),0);
});

test('explorar habilita depósitos que antes eran inaccesibles',()=>{
 const s=createWorld(41),c=s.civilizations[0];
 const before=knownStock(c,'wood');
 for(let day=0;day<9;day++)advanceDay(s,{openai:{priority:'explorer',build:'farm'}});
 assert.ok(c.ecology.search>7);
 assert.equal(c.ecology.zones.find(z=>z.id==='forest').discovered,true);
 assert.ok(knownStock(c,'wood')>before);
 assert.ok(summaryForAI(s,'openai').own.environment.zonesDiscovered>=3);
 assert.equal(summaryForAI(s,'openai').other,null);
});

test('las sequías afectan rendimiento de cultivo y recarga de agua',()=>{
 const start=createWorld(19).civilizations[0];
 const clone=()=>structuredClone(start);
 const normal=clone(),dry=clone();
 takeNatural(normal,'water',220);takeNatural(dry,'water',220); // Regrowth must start below capacity.
 const workers={farmer:3,water:2,wood:0,stone:0,builder:0,explorer:0};
 const a=environmentDay({day:8,weather:'Lluvioso'},normal,workers,1,{farms:2,wells:0,yards:0},()=>.99,()=>{});
 const b=environmentDay({day:8,weather:'Sequía'},dry,workers,1,{farms:2,wells:0,yards:0},()=>.99,()=>{});
 assert.ok(a.food>b.food);
 assert.ok(knownStock(normal,'water')>knownStock(dry,'water'));
});

test('la fauna peligrosa puede herir exploradores; la protección altera el riesgo',()=>{
 const c=createWorld(24).civilizations[0];
 ensureEcology(c).zones.find(z=>z.id==='forest').discovered=true;
 c.people[0].role='explorer';
 const before=c.people[0].health;let events=[];
 environmentDay({day:15,weather:'Templado'},c,{farmer:0,water:0,wood:0,stone:0,builder:0,explorer:1},1,{farms:0,wells:0,yards:0},()=>0,(...args)=>events.push(args));
 assert.ok(c.people[0].health<before);
 assert.ok(events.some(e=>e[1].includes('animal salvaje')));
});

test('la estructura ecológica se reconstruye en partidas antiguas sin borrar habitantes',()=>{
 const s=createWorld();delete s.civilizations[0].ecology;
 advanceDay(s);
 assert.equal(s.civilizations[0].ecology.zones.length,BIOMES.length);
 assert.ok(s.civilizations[0].people.length>0);
});
