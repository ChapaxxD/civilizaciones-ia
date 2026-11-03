import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift,summaryForAI} from '../public/engine.js';
import {assignWorkforce,validateRestPlan,updateFatigue,laborSummary} from '../public/labor.js';
import {validateManualDecision,buildManualPrompt} from '../public/manual.js';

const plan={farmer:2,water:2,wood:1,stone:1,builder:2,explorer:2};
const decision=(restPlan,laborPlan=plan)=>({priority:'builder',build:'farm',stance:'isolation',
 reason:'Planificar el descanso y la actividad laboral.',laborPlan,restPlan});
const advance=(s,a,b)=>advanceShift(s,{openai:a,gemini:b},'manual');

test('restPlan acepta 0, cuotas enteras y null, pero no valores inválidos',()=>{
 for(const value of [0,1,10,500,null])assert.equal(validateRestPlan(value),value);
 for(const invalid of [-1,501,2.2,'2',{},[]])assert.throws(()=>validateRestPlan(invalid));
 assert.equal(validateManualDecision(decision(2)).restPlan,2);
 assert.equal(validateManualDecision(decision(null)).restPlan,null);
 assert.match(buildManualPrompt(createWorld(1100),'openai'),/restPlan:2/);
});
test('descansar dos personas resta mano de obra real y no crea habitantes',()=>{
 const s=createWorld(1101);s.mode='manual';
 advance(s,decision(2),decision(0));
 const a=s.civilizations[0],b=s.civilizations[1],sum=laborSummary(a);
 assert.equal(a.people.length,10);assert.equal(sum.resting,2);assert.equal(sum.assigned,8);
 assert.equal(Object.values(a.allocation).reduce((x,y)=>x+y,0),8);
 assert.equal(b.people.filter(p=>p.resting).length,0);
 assert.equal(summaryForAI(s,'gemini').own.labor.resting,0);
 assert.equal(summaryForAI(s,'openai').other,null);
});
test('reposo resta fatiga; trabajos pesados la elevan sin capacitar al que descansa',()=>{
 const s=createWorld(1102);s.mode='manual';const c=s.civilizations[0];
 for(const p of c.people){p.fatigue=60;p.skills={farmer:0,water:0,wood:0,stone:0,builder:0,explorer:0};}
 const mining={farmer:0,water:0,wood:0,stone:10,builder:0,explorer:0};
 const before=new Map(c.people.map(p=>[p.id,p.fatigue]));
 advance(s,decision(3,mining),decision(0));
 const rested=c.people.filter(p=>p.resting),worked=c.people.filter(p=>p.role==='stone');
 assert.equal(rested.length,3);assert.equal(worked.length,7);
 assert.ok(rested.every(p=>p.fatigue<before.get(p.id)&&p.lastFatigueChange<0&&p.skills.stone===0));
 assert.ok(worked.every(p=>p.fatigue>before.get(p.id)&&p.lastFatigueChange>0));
});
test('la fatiga acumulada reduce producción física real en el mismo entorno',()=>{
 const alert=createWorld(1103),tired=createWorld(1103);
 for(const c of tired.civilizations)for(const p of c.people)p.fatigue=95;
 for(const s of [alert,tired])s.mode='manual';
 advance(alert,decision(0),decision(0));
 advance(tired,decision(0),decision(0));
 const easy=alert.civilizations[0].lastLaborReport.roles.water.total;
 const hard=tired.civilizations[0].lastLaborReport.roles.water.total;
 assert.ok(easy>hard,JSON.stringify({easy,hard}));
});
test('vivienda y alimentación alteran la recuperación durante descanso',()=>{
 const housed=createWorld(1104).civilizations[0],homeless=createWorld(1104).civilizations[1];
 for(const c of [housed,homeless]){
  c.people.forEach((p,i)=>{p.fatigue=70;p.resting=i<2;p.role=i<2?'rest':'stone';p.hunger=10;p.thirst=10});
  c.lastLaborReport={roles:{stone:{total:5}}};
 }
 updateFatigue(housed,.25,10);updateFatigue(homeless,.25,0);
 assert.ok(housed.people[0].fatigue<homeless.people[0].fatigue);
});
test('se conserva el criterio de descanso; partidas viejas siguen siendo válidas',()=>{
 const s=createWorld(1105);s.mode='manual';
 advance(s,decision(2),decision(0));
 const saved=JSON.parse(JSON.stringify(s));
 advance(s,{priority:'builder',build:'farm',stance:'isolation',reason:'Conservar el plan'},decision(0));
 assert.equal(s.civilizations[0].restPlan,2);
 assert.equal(s.civilizations[0].restingCount,2);
 const old=saved.civilizations[0];delete old.restPlan;
 for(const p of old.people){delete p.resting;delete p.previousRole;delete p.workStreak;}
 advance(saved,decision(null),decision(0));
 assert.equal(old.restPlan,null);
 assert.ok(old.people.every(p=>Number.isFinite(p.fatigue)));
});
test('descanso automático responde al agotamiento y no selecciona enfermos',()=>{
 const c=createWorld(1106).civilizations[0];
 c.people.forEach((p,i)=>{p.fatigue=i<5?90:10;});
 c.people[9].health=5;
 assignWorkforce(c,'stone',plan,null);
 assert.ok(c.people.some(p=>p.resting));
 assert.equal(c.people[9].role,'child');
 assert.equal(Object.values(c.allocation).reduce((x,y)=>x+y,0)+c.restingCount,9);
});
