import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift,summaryForAI} from '../public/engine.js';
import {parseManualJSON,validateManualDecision,buildManualPrompt} from '../public/manual.js';
import {LABOR_ROLES,validateLaborPlan,plannedCounts,assignWorkforce,eligiblePeople,trainWorkers,
 roleEfficiency,laborSummary} from '../public/labor.js';
const plan={farmer:2,water:2,wood:1,stone:1,builder:3,explorer:1};
const decision=(laborPlan)=>({priority:'build',build:'house',stance:'isolation',
 reason:'Organizar los oficios conforme a las necesidades del pueblo.',...(laborPlan===undefined?{}:{laborPlan})});
const act=(s,planA,planB)=>advanceShift(s,{openai:decision(planA),gemini:decision(planB)},'manual');

test('se admiten seis oficios, con cuotas en cero y sin obligar a producir alimentos',()=>{
 assert.deepEqual(validateLaborPlan(plan),plan);
 assert.deepEqual(plannedCounts(10,{farmer:0,water:0,wood:0,stone:0,builder:10,explorer:0}),
 {farmer:0,water:0,wood:0,stone:0,builder:10,explorer:0});
 for(const bad of [
  {farmer:1},[],{...plan,water:-1},{...plan,builder:2.3},
  {...plan,miner:1},{farmer:0,water:0,wood:0,stone:0,builder:0,explorer:0}
 ])assert.throws(()=>validateLaborPlan(bad));
 assert.equal(validateLaborPlan(null),null);
});
test('los dos pueblos pueden definir repartos distintos sin inventar habitantes',()=>{
 const s=createWorld(910);s.mode='manual';
 const alternate={farmer:0,water:0,wood:0,stone:0,builder:10,explorer:0};
 act(s,alternate,plan);
 const a=s.civilizations[0],b=s.civilizations[1];
 assert.deepEqual(a.allocation,alternate);assert.deepEqual(b.allocation,plan);
 assert.equal(a.people.filter(p=>p.role==='farmer').length,0);
 assert.equal(a.people.filter(p=>p.role==='water').length,0);
 assert.equal(a.people.filter(p=>p.role==='builder').length,10);
 assert.equal(b.people.filter(p=>p.role==='builder').length,3);
 assert.equal(a.people.length,10);assert.equal(b.people.length,10);
});
test('elegir no producir alimento ni agua genera escasez real, no producción gratuita',()=>{
 const s=createWorld(911),control=createWorld(911);s.mode='manual';control.mode='manual';
 act(s,{farmer:0,water:0,wood:0,stone:0,builder:10,explorer:0},
 {farmer:0,water:0,wood:0,stone:0,builder:10,explorer:0});
 act(control,{farmer:4,water:4,wood:0,stone:0,builder:2,explorer:0},
 {farmer:4,water:4,wood:0,stone:0,builder:2,explorer:0});
 assert.ok(s.civilizations[0].resources.food<control.civilizations[0].resources.food);
 assert.ok(s.civilizations[0].resources.water<control.civilizations[0].resources.water);
});
test('el reparto se normaliza cuando disminuyen los trabajadores aptos',()=>{
 const s=createWorld(912),c=s.civilizations[0];
 c.people[0].health=5;
 const assigned=assignWorkforce(c,'build',plan),count=eligiblePeople(c).length;
 assert.equal(count,9);assert.equal(Object.values(assigned).reduce((a,b)=>a+b,0),9);
 assert.equal(c.people.filter(p=>p.role==='child').length,1);
 assert.equal(laborSummary(c).unavailable,1);
 assert.equal(laborSummary(c).eligible,9);
 assert.equal(laborSummary(c).governmentPlan.builder,3);
});
test('la planificación elegida persiste si la IA la omite y se borra con null explícito',()=>{
 const s=createWorld(913);s.mode='manual';
 const deliberate={...plan,farmer:0,builder:5};
 act(s,deliberate,undefined);
 assert.equal(s.civilizations[0].laborPlan.builder,5);
 act(s,undefined,undefined);
 assert.equal(s.civilizations[0].laborPlan.builder,5);
 assert.equal(s.civilizations[0].allocation.builder,5);
 act(s,null,undefined);
 assert.equal(s.civilizations[0].laborPlan,null);
 assert.ok(s.civilizations[0].allocation.builder>0);
 assert.equal(s.civilizations[0].allocation.builder,3); // Reparto automático para 10 personas con prioridad de construcción.
 assert.notEqual(s.civilizations[0].allocation.builder,5);
});
test('cada habitante conserva habilidad al ser reasignado y empieza sin dominar otro oficio',()=>{
 const c=createWorld(914).civilizations[0];
 const chosen=c.people[0];
 chosen.role='farmer';chosen.skills={farmer:30,water:0,wood:0,stone:0,builder:0,explorer:0};
 assignWorkforce(c,'farmer',{farmer:10,water:0,wood:0,stone:0,builder:0,explorer:0});
 assert.equal(chosen.role,'farmer');
 const old=chosen.skills.farmer;
 trainWorkers(c,{farmer:true},.25);
 assert.ok(chosen.skills.farmer>old);
 assignWorkforce(c,'builder',{farmer:0,water:0,wood:0,stone:0,builder:10,explorer:0});
 assert.equal(chosen.role,'builder');
 assert.ok(chosen.skills.farmer>old);
 assert.equal(chosen.skills.builder,0);
});
test('la capacitación solo mejora al realizar una tarea; huelgas y ocio no capacitan',()=>{
 const c=createWorld(915).civilizations[0];
 assignWorkforce(c,'stone',{farmer:0,water:0,wood:0,stone:10,builder:0,explorer:0});
 const first=c.people[0];
 first.refusesWork=true;
 trainWorkers(c,{stone:false},.25);
 assert.equal(first.skills.stone,0);
 trainWorkers(c,{stone:true},.25);
 assert.equal(first.skills.stone,0);
 first.refusesWork=false;
 trainWorkers(c,{stone:true},.25);
 assert.equal(first.skills.stone,.75);
});
test('especialistas formados producen más, pero nunca crean reservas de piedra inexistente',()=>{
 const plain=createWorld(916),skilled=createWorld(916);
 plain.mode='manual';skilled.mode='manual';
 for(const c of skilled.civilizations)for(const p of c.people){
  p.skills={farmer:100,water:100,wood:100,stone:100,builder:100,explorer:100};
 }
 const specialized={farmer:3,water:3,wood:1,stone:2,builder:1,explorer:0};
 act(plain,specialized,specialized);act(skilled,specialized,specialized);
 assert.ok(skilled.civilizations[0].resources.food>plain.civilizations[0].resources.food);
 assert.ok(skilled.civilizations[0].resources.water>plain.civilizations[0].resources.water);
 assert.ok(skilled.civilizations[0].resources.stone>plain.civilizations[0].resources.stone);
 const c=skilled.civilizations[0];
 assert.ok(roleEfficiency(c,'water')<=1.2);
 assert.ok(roleEfficiency(c,'stone')<=1.2);
});
test('la IA conoce los trabajadores, roles y experiencias propios, no los del otro pueblo',()=>{
 const s=createWorld(917);s.mode='manual';
 act(s,plan,undefined);
 const own=summaryForAI(s,'openai'),foreign=summaryForAI(s,'gemini');
 assert.equal(own.own.labor.eligible,10);
 assert.deepEqual(own.own.labor.actual,plan);
 assert.ok(own.own.labor.individuals.every(x=>Number.isFinite(x.experience)));
 assert.equal(foreign.own.labor.governmentPlan,null);
 assert.equal(own.other,null);
});
test('el modo manual comunica a ambas IA los campos y valida sin borrar planes anteriores',()=>{
 const s=createWorld(918);
 const text=buildManualPrompt(s,'openai');
 assert.ok(text.includes('laborPlan:'));
 const d=validateManualDecision(decision(plan));
 assert.deepEqual(d.laborPlan,plan);
 const omitted=validateManualDecision(decision(undefined));
 assert.equal(omitted.laborPlan,undefined);
 assert.equal(parseManualJSON(JSON.stringify(decision(null))).laborPlan,null);
 assert.throws(()=>validateManualDecision(decision({farmer:2})),/laborPlan debe incluir/);
});
test('partidas antiguas sin experiencia individual siguen cargando y evolucionando',()=>{
 const s=createWorld(919);s.mode='manual';
 for(const c of s.civilizations){
  delete c.laborPlan;
  for(const p of c.people)delete p.skills;
 }
 act(s,plan,plan);
 assert.deepEqual(s.civilizations[0].allocation,plan);
 assert.equal(s.civilizations[0].people.length,10);
 assert.ok(s.civilizations[0].people.every(p=>p.skills&&LABOR_ROLES.every(role=>Number.isFinite(p.skills[role]))));
});

test('si el consejo ciudadano reemplaza a la IA deja de obedecer su antiguo plan laboral',()=>{
 const s=createWorld(920),c=s.civilizations[0];s.mode='manual';
 act(s,{farmer:0,water:0,wood:0,stone:0,builder:10,explorer:0},undefined);
 assert.equal(c.allocation.builder,10);
 c.government.system='council';
 act(s,undefined,undefined);
 assert.equal(c.lastDecision.source,'consejo');
 assert.equal(c.laborPlan,null);
 assert.ok(c.allocation.farmer>=1);
 assert.ok(c.allocation.water>=1);
 assert.ok(c.allocation.builder<10);
});
