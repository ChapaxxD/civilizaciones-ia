import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift,summaryForAI} from '../public/engine.js';
import {LABOR_ROLES,recordLaborShift,laborSummary} from '../public/labor.js';
const plan={farmer:2,water:2,wood:1,stone:1,builder:2,explorer:2};
const act=(laborPlan,actions=[])=>({priority:'builder',build:'farm',stance:'isolation',
 reason:'Medir efectos reales del trabajo',laborPlan,actions});
test('no presenta cifras antes de realizar un turno de seis horas',()=>{
 const s=createWorld(950);
 assert.equal(summaryForAI(s,'openai').own.labor.lastProductivity,null);
 assert.deepEqual(summaryForAI(s,'openai').own.labor.productivityHistory,[]);
});
test('la producción por oficio aparece para cada civilización y permanece aislada',()=>{
 const s=createWorld(951);s.mode='manual';
 advanceShift(s,{openai:act(plan),gemini:act({farmer:0,water:0,wood:0,stone:0,builder:10,explorer:0})},'manual');
 const a=summaryForAI(s,'openai'),b=summaryForAI(s,'gemini');
 const report=a.own.labor.lastProductivity;
 assert.equal(report.day,1);assert.equal(report.hour,6);
 assert.deepEqual(Object.keys(report.roles),LABOR_ROLES);
 assert.equal(report.roles.farmer.workers,2);
 assert.equal(report.roles.water.workers,2);
 assert.equal(report.roles.farmer.unit,'alimentos');
 assert.equal(report.roles.builder.unit,'puntos % de obra');
 assert.ok(report.roles.farmer.total>0);
 assert.ok(report.roles.water.total>0);
 assert.ok(report.roles.farmer.perWorker>0);
 assert.equal(b.own.labor.lastProductivity.roles.farmer.total,0);
 assert.equal(b.own.labor.lastProductivity.roles.water.total,0);
 assert.equal(a.other,null);
 assert.equal(b.other,null);
});
test('el resultado de construir con dos trabajadores supera al de uno cuando hay obra activa',()=>{
 const single=createWorld(952),double=createWorld(952);
 for(const s of [single,double]){s.mode='manual';s.civilizations[0].buildings.push({kind:'farm',progress:.2,x:-27,z:13});}
 const one={farmer:4,water:3,wood:1,stone:1,builder:1,explorer:0};
 const two={farmer:4,water:2,wood:1,stone:1,builder:2,explorer:0};
 advanceShift(single,{openai:act(one,[{type:'work_on',buildingId:3}]),gemini:act(plan)},'manual');
 advanceShift(double,{openai:act(two,[{type:'work_on',buildingId:3}]),gemini:act(plan)},'manual');
 const a=single.civilizations[0].lastLaborReport.roles.builder;
 const b=double.civilizations[0].lastLaborReport.roles.builder;
 assert.equal(a.workers,1);assert.equal(b.workers,2);
 assert.ok(a.total>0&&b.total>a.total);
 assert.ok(double.civilizations[0].buildings[2].progress>single.civilizations[0].buildings[2].progress);
});
test('experiencia registrada proviene de trabajo real y se acumula entre jornadas',()=>{
 const s=createWorld(953);s.mode='manual';
 advanceShift(s,{openai:act(plan),gemini:act(plan)},'manual');
 let p=s.civilizations[0].lastLaborReport.roles.farmer;
 assert.ok(p.experienceEarned>0);
 assert.ok(p.skillMultiplier>=1);
 const initial=s.civilizations[0].laborHistory.length;
 advanceShift(s,{openai:act(plan),gemini:act(plan)},'manual');
 p=s.civilizations[0].lastLaborReport.roles.farmer;
 assert.ok(p.skillMultiplier>=1);
 assert.equal(s.civilizations[0].laborHistory.length,initial+1);
 assert.equal(summaryForAI(s,'openai').own.labor.productivityHistory.length,2);
});
test('sin trabajadores no se registran producción ni experiencia inventada en ese oficio',()=>{
 const s=createWorld(954);s.mode='manual';
 const empty={farmer:0,water:0,wood:0,stone:0,builder:10,explorer:0};
 advanceShift(s,{openai:act(empty),gemini:act(plan)},'manual');
 const report=s.civilizations[0].lastLaborReport;
 for(const role of ['farmer','water','wood','stone','explorer']){
  assert.equal(report.roles[role].workers,0);
  assert.equal(report.roles[role].total,0);
  assert.equal(report.roles[role].perWorker,0);
  assert.equal(report.roles[role].experienceEarned,0);
 }
});
test('el historial medido conserva a lo sumo 32 turnos y no reinicia partida',()=>{
 const s=createWorld(955);s.mode='manual';
 for(let i=0;i<35;i++)advanceShift(s,{openai:act(plan),gemini:act(plan)},'manual');
 const c=s.civilizations[0],v=summaryForAI(s,'openai');
 assert.equal(c.laborHistory.length,32);
 assert.ok(v.own.labor.productivityHistory.length<=8);
 assert.equal(c.lastLaborReport.day,s.day+(s.hour?1:0));
 const snapshot=JSON.parse(JSON.stringify(s));
 assert.deepEqual(snapshot.civilizations[0].laborHistory,c.laborHistory);
});
test('informa las bonificaciones en lugar de fabricar producción a partir de reservas',()=>{
 const c=createWorld(956).civilizations[0];
 const empty=Object.fromEntries(LABOR_ROLES.map(r=>[r,0]));
 recordLaborShift(c,{day:7,hour:12,worked:empty,outputs:empty,
  efficiencies:Object.fromEntries(LABOR_ROLES.map(r=>[r,1])),beforeSkills:{}});
 assert.equal(laborSummary(c).lastProductivity.roles.stone.total,0);
 assert.equal(laborSummary(c).lastProductivity.roles.stone.perWorker,0);
 assert.equal(laborSummary(c).lastProductivity.roles.stone.experienceEarned,0);
});
