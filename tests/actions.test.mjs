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

test('un constructor aporta avances pequeños a tres granjas sin perderlos por redondeo',()=>{
 const s=createWorld(750);s.mode='manual';const c=s.civilizations[0];
 for(let i=0;i<3;i++)c.buildings.push({kind:'farm',progress:.15,x:-25-i*5,z:9});
 const before=c.buildings.slice(-3).map(b=>b.progress);
 advanceShift(s,{openai:decision([], 'farmer'),gemini:decision([], 'farmer')},'manual');
 const after=c.buildings.slice(-3).map(b=>b.progress);
 assert.equal(after.length,3);
 for(let i=0;i<3;i++)assert.ok(after[i]>before[i]&&after[i]<.20,
  'Cada granja debe sumar avance físico inferior a cinco puntos porcentuales');
});
test('work_on selecciona una granja existente, sin construir ni volver a cobrar recursos',()=>{
 const s=createWorld(751);s.mode='manual';const c=s.civilizations[0];
 for(let i=0;i<3;i++)c.buildings.push({kind:'farm',progress:.15,x:-22-i*5,z:12});
 const before=c.buildings.length,buildings=c.buildings.slice(-3).map(b=>b.progress);
 const d=decision([{type:'work_on',buildingId:4}],'builder');
 advanceShift(s,{openai:d,gemini:decision()},'manual');
 assert.equal(c.buildings.length,before);
 assert.equal(c.focusProjectId,4);
 assert.ok(c.buildings[3].progress>buildings[1]);
 assert.equal(c.buildings[2].progress,buildings[0]);
 assert.equal(c.buildings[4].progress,buildings[2]);
 assert.ok(s.events.some(e=>e.who==='openai'&&e.text.includes('Granja #4')));
 assert.equal(summaryForAI(s,'openai').own.buildings[3].prioritized,true);
 assert.equal(summaryForAI(s,'openai').own.buildings[3].buildingId,4);
 assert.ok(!s.events.some(e=>e.who==='openai'&&e.text.includes('Se reservaron los materiales')));
});
test('un trabajo prioritario no bloquea proyectos futuros y no cobra materiales al terminar',()=>{
 const s=createWorld(752);s.mode='manual';const c=s.civilizations[0];
 c.buildings.push({kind:'well',progress:.98,x:-30,z:5});
 const n=c.buildings.length;
 advanceShift(s,{openai:decision([{type:'work_on',buildingId:n}],'builder'),gemini:decision()},'manual');
 assert.equal(c.buildings.length,n);
 assert.equal(c.buildings.at(-1).progress,1);
 assert.equal(summaryForAI(s,'openai').own.buildings.at(-1).complete,true);
 advanceShift(s,{openai:decision([], 'builder'),gemini:decision()},'manual');
 assert.equal(c.focusProjectId,null);
});
test('no se puede priorizar un proyecto inexistente, terminado o un identificador inválido',()=>{
 assert.throws(()=>validateActions([{type:'work_on',buildingId:0}]),/entero positivo/);
 assert.throws(()=>validateActions([{type:'work_on',buildingId:1.5}]),/entero positivo/);
 assert.throws(()=>validateActions([{type:'work_on',buildingId:'3'}]),/entero positivo/);
 const s=createWorld(753);s.mode='manual';const c=s.civilizations[0];
 const before=c.buildings.length;
 advanceShift(s,{openai:decision([{type:'work_on',buildingId:1},{type:'work_on',buildingId:400}],'builder'),gemini:decision()},'manual');
 assert.equal(c.focusProjectId,null);
 assert.equal(c.buildings.length,before);
 assert.ok(s.events.some(e=>e.text.includes('no existe o ya está terminada')));
});
test('la primera propuesta puede ejecutarse desde una partida antigua sin migrar edificios',()=>{
 const s=createWorld(754);s.day=12;s.hour=6;s.mode='manual';const c=s.civilizations[0];
 delete c.focusProjectId;
 c.buildings.push({kind:'farm',progress:.4,x:-29,z:6});
 const prior=JSON.parse(JSON.stringify(c.buildings));
 const options=summaryForAI(s,'openai').own.actionOptions;
 assert.ok(options.allowedTypes.includes('work_on'));
 assert.equal(options.workOn.activeBuildings[0].buildingId,c.buildings.length);
 assert.equal(summaryForAI(s,'openai').own.buildings.at(-1).progressPercent,40);
 advanceShift(s,{openai:decision([{type:'work_on',buildingId:c.buildings.length}],'builder'),gemini:decision()},'manual');
 assert.equal(c.buildings.length,prior.length);
 assert.ok(c.buildings.at(-1).progress>.4);
});

test('priorizar la misma obra no gasta nuevos materiales frente a un turno equivalente',()=>{
 const x=createWorld(755),y=createWorld(755);x.mode=y.mode='manual';
 for(const s of [x,y])s.civilizations[0].buildings.push({kind:'farm',progress:.25,x:-29,z:9});
 advanceShift(x,{openai:decision([{type:'work_on',buildingId:3}],'builder'),gemini:decision()},'manual');
 advanceShift(y,{openai:decision([],'builder'),gemini:decision()},'manual');
 assert.deepEqual(x.civilizations[0].resources,y.civilizations[0].resources);
 assert.equal(x.civilizations[0].buildings.length,y.civilizations[0].buildings.length);
});
