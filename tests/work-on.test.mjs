import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift,summaryForAI} from '../public/engine.js';
import {validateActions} from '../public/actions.js';
import {projectPortfolio,captureTurn,completeTurn} from '../public/reports.js';
import {citizenActivity} from '../public/visual-state.js';

const decide=(actions=[],priority='farmer')=>({priority,build:'farm',stance:'isolation',
 reason:'Organizar las construcciones de la comunidad',actions});
const installProjects=(s)=>{
 const c=s.civilizations[0],side=c.side;
 c.buildings.push(
  {kind:'farm',x:side*16,z:11,progress:.40,startedDay:3},
  {kind:'farm',x:side*23,z:11,progress:.40,startedDay:3},
  {kind:'farm',x:side*30,z:11,progress:.40,startedDay:3});
 return c;
};

test('priorizar una obra existente requiere el mismo identificador que ve la IA',()=>{
 const s=createWorld(700),c=installProjects(s);
 const listed=summaryForAI(s,'openai').own.buildings;
 assert.deepEqual(listed.slice(-3).map(p=>p.buildingId),[3,4,5]);
 assert.ok(listed.slice(-3).every(p=>p.progressPercent===40&&!p.complete));
 assert.deepEqual(validateActions([{type:'work_on',buildingId:4}]),[{type:'work_on',buildingId:4}]);
 assert.throws(()=>validateActions([{type:'work_on',buildingId:0}]),/buildingId/);
 assert.throws(()=>validateActions([{type:'work_on',buildingId:'4'}]),/buildingId/);
 assert.throws(()=>validateActions([{type:'work_on',buildingId:1.5}]),/buildingId/);
 assert.equal(projectPortfolio(c).active.length,3);
});

test('tres granjas avanzan realmente incluso si cada obra recibe menos de 0,05 del total',()=>{
 const s=createWorld(701);s.mode='manual';const c=installProjects(s);
 const previous=c.buildings.slice(-3).map(b=>b.progress);
 advanceShift(s,{openai:decide(),gemini:decide()},'manual');
 const changes=c.buildings.slice(-3).map((b,i)=>b.progress-previous[i]);
 assert.ok(changes.every(change=>change>0&&change<.05),'Debe guardar avances fraccionarios, no descartarlos');
 assert.equal(c.buildings.length,5);
 assert.equal(s.hour,6);
});

test('work_on concentra constructores en una granja sin crear edificios ni volver a pagar madera o piedra',()=>{
 const selected=createWorld(702),baseline=createWorld(702);
 selected.mode='manual';baseline.mode='manual';
 const a=installProjects(selected),b=installProjects(baseline);
 const before=a.buildings.length;
 advanceShift(selected,{openai:decide([{type:'work_on',buildingId:4}],'builder'),gemini:decide()},'manual');
 advanceShift(baseline,{openai:decide([], 'builder'),gemini:decide()},'manual');
 assert.equal(a.buildings.length,before);
 assert.ok(a.buildings[3].progress>b.buildings[3].progress);
 assert.equal(a.buildings[2].progress,.40);
 assert.equal(a.buildings[4].progress,.40);
 assert.deepEqual(a.resources,b.resources);
 assert.equal(a.focusProjectId,4);
 assert.ok(a.people.filter(p=>p.role==='builder').some(p=>citizenActivity(a,p).x===Math.abs(a.buildings[3].x)));
 assert.equal(projectPortfolio(a).active.find(p=>p.id===4).prioritized,true);
});

test('priorizar un edificio inexistente o ya terminado no crea proyectos ni gasta materiales',()=>{
 const s=createWorld(703);s.mode='manual';const c=installProjects(s);
 const before=c.buildings.length;
 advanceShift(s,{openai:decide([{type:'work_on',buildingId:900},{type:'work_on',buildingId:1}]),gemini:decide()},'manual');
 assert.equal(c.buildings.length,before);
 assert.equal(c.focusProjectId,null);
 assert.ok(s.events.some(e=>e.who==='openai'&&e.text.includes('no existe o ya está terminada')));
});

test('priorización dura un turno y luego la IA puede redistribuir o elegir otra obra',()=>{
 const s=createWorld(704);s.mode='manual';const c=installProjects(s);
 advanceShift(s,{openai:decide([{type:'work_on',buildingId:3}],'builder'),gemini:decide()},'manual');
 assert.equal(c.focusProjectId,3);
 const previous=c.buildings[4].progress;
 advanceShift(s,{openai:decide([], 'builder'),gemini:decide()},'manual');
 assert.equal(c.focusProjectId,null);
 assert.ok(c.buildings[4].progress>previous);
});

test('los informes registran la acción real y la terminación física cuando corresponde',()=>{
 const s=createWorld(705);s.mode='manual';const c=s.civilizations[0];
 c.buildings.push({kind:'farm',x:-18,z:10,progress:.99,startedDay:2});
 const before=captureTurn(s);
 advanceShift(s,{openai:decide([{type:'work_on',buildingId:3}],'builder'),gemini:decide()},'manual');
 const reports=completeTurn(s,before,'manual'),a=reports.find(r=>r.civilization==='openai');
 assert.ok(c.buildings[2].progress===1);
 assert.ok(a.finished.includes('Granja'));
 assert.deepEqual(a.orders,[{type:'work_on',buildingId:3}]);
});
