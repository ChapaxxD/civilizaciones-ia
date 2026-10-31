import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift,advanceDay,summaryForAI,continuePolicy} from '../public/engine.js';
import {pendingManual,continuation,validateManualDecision} from '../public/manual.js';

const order=(reason='Mantener el abastecimiento')=>({priority:'water',build:'well',stance:'isolation',civicPolicy:'dialogue',reason,objective:'Desarrollar una red comunitaria de reservas de agua'});
test('cuatro turnos de 6h equivalen a un día, y el historial se registra una vez',()=>{
 const s=createWorld(723);
 for(const [index,hour] of [6,12,18,0].entries()){
  advanceShift(s,{openai:order(),gemini:order()},'manual');
  assert.equal(s.hour,hour);
  assert.equal(s.day,index===3?1:0);
 }
 assert.equal(s.civilizations[0].history.length,1);
 assert.equal(s.civilizations[1].history.length,1);
 assert.ok(s.civilizations[0].people[0].age>=18);
});
test('un día no puede consumir cuatro días de alimentos y agua',()=>{
 const s=createWorld(59);
 const r={...s.civilizations[0].resources};
 for(let i=0;i<4;i++)advanceShift(s,{openai:order(),gemini:order()},'manual');
 const c=s.civilizations[0];
 assert.ok(c.resources.water>=0&&c.resources.food>=0);
 assert.ok(c.resources.water<r.water+100);
 assert.ok(c.resources.food<r.food+100);
 const grown=c.people[0].age;
 assert.ok(grown>=18 && grown<60);
});
test('el clima no cambia dentro de un día de cuatro turnos',()=>{
 const s=createWorld(702);
 advanceShift(s,{openai:order(),gemini:order()},'manual');
 const climate=s.weather;
 for(let i=0;i<3;i++){advanceShift(s,{openai:order(),gemini:order()},'manual');assert.equal(s.weather,climate);}
});
test('continuar un plan no repite las donaciones o comunicaciones puntuales',()=>{
 const s=createWorld(71),c=s.civilizations[0];
 advanceShift(s,{openai:{...order(),donateFood:12,message:'Ofrecemos asistencia'},gemini:order()},'manual');
 const d=continuation(s,'openai');
 assert.equal(d.donateFood,0);assert.equal(d.donateWater,0);
 assert.equal(d.message,'');assert.equal(d.objective,'Desarrollar una red comunitaria de reservas de agua');
 assert.equal(d.priority,'water');
});
test('cada intervalo requiere decisiones nuevas sin adelantar el reloj al guardar',()=>{
 const s=createWorld(181);s.mode='manual';
 const pending=pendingManual(s);
 pending.decisions.openai=validateManualDecision(order());
 assert.equal(s.day,0);assert.equal(s.hour,0);
 assert.equal(pendingManual(s).decisions.openai.priority,'water');
 advanceShift(s,{openai:order(),gemini:order()},'manual');
 assert.equal(s.hour,6);
 assert.equal(pendingManual(s).hour,6);
 assert.deepEqual(pendingManual(s).decisions,{});
});
test('el puente solo aparece al llegar al día 21; nunca se filtran datos antes',()=>{
 const s=createWorld(333);
 for(let i=0;i<20;i++)advanceDay(s);
 assert.equal(s.day,20);assert.equal(s.hour,0);
 const before=summaryForAI(s,'openai');
 assert.equal(before.day,21);
 assert.equal(before.contactEnabled,true);
 advanceShift(s,{openai:{...order(),stance:'cooperate'},gemini:{...order(),stance:'cooperate'}},'manual');
 assert.equal(s.day,20);
 assert.equal(s.hour,6);
 assert.ok(s.events.some(e=>e.text.includes('puente central')));
});
test('una partida previa diaria puede continuar en fracciones de 6 horas',()=>{
 const s=createWorld(618);
 for(let i=0;i<4;i++)advanceDay(s);
 assert.equal(s.day,4);
 advanceShift(s,{openai:order(),gemini:order()},'manual');
 assert.equal(s.day,4);assert.equal(s.hour,6);
 advanceDay(s,{openai:order(),gemini:order()},'manual');
 assert.equal(s.day,5);assert.equal(s.hour,0);
});

test('tras 365 días de cuatro turnos cada habitante envejece un año, no cuatro',()=>{
 const s=createWorld(59),c=s.civilizations[0],original=c.people[0],start=original.age;
 for(let i=0;i<365*4;i++){
  // Entorno controlado para ensayar el reloj, independientemente de una estrategia fatal.
  for(const civ of s.civilizations){
   civ.resources.food=300;civ.resources.water=300;
   for(const p of civ.people){p.health=100;p.hunger=0;p.thirst=0;}
  }
  advanceShift(s,{openai:order(),gemini:order()},'manual');
 }
 assert.equal(s.day,365);assert.equal(s.hour,0);
 assert.ok(original.age>=start+.995&&original.age<=start+1.005, 'Edad incorrecta: '+(original.age-start));
 for(const faction of s.civilizations){
  assert.equal(faction.history.at(-1)?.day,365);
  assert.ok(Object.values(faction.resources).every(x=>Number.isFinite(x)&&x>=0));
 }
});
