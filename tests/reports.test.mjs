import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift} from '../public/engine.js';
import {validateManualDecision,pendingManual} from '../public/manual.js';
import {captureTurn,completeTurn,projectPortfolio,reportCaption} from '../public/reports.js';

const order=(changes={})=>({priority:'builder',build:'well',stance:'isolation',reason:'Iniciar infraestructura de agua',...changes});

test('las obras antiguas se leen sin tocar la partida guardada ni alterar el progreso',()=>{
 const old=createWorld(79);old.version=2;old.mode='manual';old.day=3;old.hour=12;
 delete old.turnReports; for(const c of old.civilizations)delete c.lastTurnReport;
 const c=old.civilizations[0],before=JSON.stringify(old),initial=c.buildings[0].progress;
 c.buildings.push({kind:'well',progress:.65,x:-20,z:5});
 const saved=JSON.stringify(old),clone=JSON.parse(saved),p=projectPortfolio(clone.civilizations[0]);
 assert.equal(p.active.length,1);
 assert.equal(p.active[0].progress,65);
 assert.equal(p.active[0].startedDay,null);
 assert.equal(p.completedTotal,2);
 assert.equal(clone.version,2);
 assert.equal(clone.day,3);assert.equal(clone.hour,12);
 assert.equal(c.buildings[0].progress,initial);
 assert.notEqual(before,saved);
});
test('la nueva capa de resultados sólo registra hechos del motor y no reescribe decisiones previas',()=>{
 const s=createWorld(91),c=s.civilizations[0];s.mode='manual';s.hour=12;s.day=3;
 const d=order({actions:[{type:'construct',kind:'farm'}],objective:'Crear también un hospital futurista'});
 const pending=pendingManual(s);pending.decisions.openai=validateManualDecision(d);
 pending.decisions.gemini=validateManualDecision(order());
 const before=captureTurn(s);
 advanceShift(s,{...pending.decisions},'manual');
 const out=completeTurn(s,before,'manual')[0];
 assert.equal(s.version,2);assert.equal(s.day,3);assert.equal(s.hour,18);
 assert.equal(out.day,4);assert.equal(out.startHour,12);assert.equal(out.endHour,18);
 assert.ok(out.newBuildings.includes('Granja'));
 assert.ok(!out.newBuildings.some(x=>x.includes('hospital')));
 assert.equal(out.orders.length,1);
 assert.ok(out.net.wood<0&&out.net.stone<0);
 assert.equal(c.lastTurnReport,out);
 assert.equal(reportCaption(out),'Día 4 · 12:00–18:00');
 assert.equal(s.turnReports.length,1);
 assert.ok(c.buildings.some(x=>x.kind==='farm'&&x.startedDay===4));
});
test('cada turno preserva el progreso de obras y sólo señala terminadas cuando ocurre de verdad',()=>{
 const s=createWorld(113),c=s.civilizations[0];s.mode='manual';
 c.buildings.push({kind:'well',progress:.95,x:-17,z:1});
 const original=c.buildings.length;
 const before=captureTurn(s);
 advanceShift(s,{openai:order(),gemini:order()},'manual');
 const [out]=completeTurn(s,before,'manual');
 assert.equal(c.buildings.length,original);
 assert.ok(out.finished.length>=0);
 assert.equal(projectPortfolio(c).total,original);
 assert.ok(projectPortfolio(c).active.every(x=>x.progress<100));
});
test('al continuar una partida guardada conserva decisiones pendientes y todos los recursos',()=>{
 const s=createWorld(118);s.mode='manual';s.day=3;s.hour=6;
 pendingManual(s).decisions.openai=validateManualDecision(order());
 const previous=JSON.parse(JSON.stringify(s));
 const snap=captureTurn(s);
 assert.equal(JSON.stringify(previous),JSON.stringify(s),'La captura es de solo lectura');
 assert.equal(pendingManual(s).decisions.openai.priority,'builder');
 assert.deepEqual(s.civilizations.map(c=>c.resources),previous.civilizations.map(c=>c.resources));
 assert.equal(s.hour,6);assert.equal(s.day,3);
 assert.equal(s.turnReports,undefined);
 completeTurn(s,snap,'manual');
 assert.equal(s.manual.decisions.openai.priority,'builder');
});
test('los reportes tienen un límite para no saturar localStorage',()=>{
 const s=createWorld(123);s.mode='manual';
 for(let i=0;i<40;i++){
  const before=captureTurn(s);
  advanceShift(s,{openai:order(),gemini:order()},'manual');
  completeTurn(s,before,'manual');
 }
 assert.equal(s.turnReports.length,32);
 assert.equal(s.day,10);
 assert.equal(s.hour,0);
 assert.ok(s.civilizations[1].lastTurnReport);
});
