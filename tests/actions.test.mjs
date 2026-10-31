import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift,summaryForAI} from '../public/engine.js';
import {validateActions,ACTION_EXAMPLES} from '../public/actions.js';
import {validateManualDecision,continuation} from '../public/manual.js';

const decision=(actions=[],priority='farmer')=>({
 priority,build:'farm',stance:'isolation',reason:'Experimentar con trabajo y recursos físicos',actions
});
test('una IA puede combinar varias acciones diferentes y sus construcciones gastan materiales',()=>{
 const s=createWorld(190),c=s.civilizations[0];
 const initial={...c.resources},count=c.buildings.length;
 advanceShift(s,{openai:decision([{type:'construct',kind:'farm'},{type:'survey'}],'builder'),gemini:decision()},'manual');
 assert.equal(c.buildings.length,count+1);
 assert.equal(c.buildings.at(-1).kind,'farm');
 assert.ok(c.resources.wood<initial.wood);
 assert.ok(c.resources.stone<initial.stone);
 assert.ok(c.ecology.search>0);
 assert.ok(s.events.some(e=>e.text.includes('Orden de construcción iniciada')));
});
test('la recolección dirigida se ejecuta solo si hay trabajadores y reservas en región descubierta',()=>{
 const a=createWorld(200),b=createWorld(200);
 const before=a.civilizations[0].ecology.zones[0].stock.food;
 advanceShift(a,{openai:decision([{type:'harvest',resource:'food',zone:'valley'}]),gemini:decision()},'manual');
 advanceShift(b,{openai:decision(),gemini:decision()},'manual');
 const zA=a.civilizations[0].ecology.zones[0].stock.food;
 const zB=b.civilizations[0].ecology.zones[0].stock.food;
 assert.ok(zA<zB,'La expedición debe extraer existencias físicas, no crearlas');
 assert.ok(zA<before);
});
test('el racionamiento ahorra recursos pero aumenta necesidades humanas',()=>{
 const a=createWorld(201),b=createWorld(201);
 advanceShift(a,{openai:decision([{type:'ration',food:0.5,water:0.5}]),gemini:decision()},'manual');
 advanceShift(b,{openai:decision(),gemini:decision()},'manual');
 const x=a.civilizations[0],y=b.civilizations[0];
 assert.ok(x.resources.food>y.resources.food);
 assert.ok(x.resources.water>y.resources.water);
 assert.ok(x.people[0].hunger>y.people[0].hunger);
 assert.ok(x.people[0].thirst>y.people[0].thirst);
});
test('las acciones inválidas se rechazan, no se ejecutan como historias',()=>{
 assert.throws(()=>validateActions([{type:'teleport',zone:'frontier'}]),/reconocida/);
 assert.throws(()=>validateActions(Array.from({length:5},()=>({type:'survey'}))),/Máximo 4/);
 assert.throws(()=>validateActions([{type:'construct',kind:'hospital'}]),/Construcción/);
 assert.throws(()=>validateActions([{type:'ration',food:.15,water:1}]),/Ración/);
 assert.throws(()=>validateActions([{type:'harvest',resource:'uranium',zone:'forest'}]),/Recurso/);
});
test('el motor rechaza trabajar en biomas que todavía son desconocidos',()=>{
 const s=createWorld(208);
 advanceShift(s,{openai:decision([{type:'harvest',resource:'wood',zone:'forest'}]),gemini:decision()},'manual');
 assert.ok(s.events.some(e=>e.text.includes('zona todavía no explorada')));
 assert.equal(s.civilizations[0].ecology.zones.find(z=>z.id==='forest').discovered,false);
});
test('continuar estrategia no repite extracción puntual, obras o restricciones',()=>{
 const s=createWorld(213);
 advanceShift(s,{openai:decision([
   {type:'construct',kind:'farm'},
   {type:'harvest',resource:'water',zone:'river'},
   {type:'ration',food:.75,water:.9}
 ]),gemini:decision()},'manual');
 const ongoing=s.civilizations[0].buildings.length;
 const renewed=continuation(s,'openai');
 assert.deepEqual(renewed.actions,[]);
 advanceShift(s,{openai:renewed,gemini:decision()},'manual');
 assert.equal(s.civilizations[0].buildings.length,ongoing);
 assert.equal(s.civilizations[0].ration.food,1);
});
test('las opciones visibles a la IA solo listan áreas descubiertas',()=>{
 const s=createWorld();
 const options=summaryForAI(s,'openai').own.actionOptions;
 assert.equal(options.maxPerTurn,4);
 assert.deepEqual(options.knownZones,['valley','river']);
 assert.ok(!options.knownZones.includes('forest'));
});
test('validación manual conserva secuencia de operaciones, sin alterar los tipos',()=>{
 const d=validateManualDecision({...decision(ACTION_EXAMPLES)});
 assert.deepEqual(d.actions,ACTION_EXAMPLES);
});
