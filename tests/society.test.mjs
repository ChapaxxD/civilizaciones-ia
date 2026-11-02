import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceDay,summaryForAI} from '../public/engine.js';
import {ensureSociety, societySummary, socialDay, autonomousMigration} from '../public/society.js';

test('los ciudadanos comienzan con diferencias individuales y reglas iguales en ambos territorios',()=>{
 const s=createWorld(91),[a,b]=s.civilizations;
 assert.equal(societySummary(a).system,'ai');
 assert.deepEqual(a.people.map(p=>p.personality),b.people.map(p=>p.personality));
 assert.deepEqual(a.people.map(p=>p.trust),b.people.map(p=>p.trust));
 assert.notEqual(a.people[0].personality.independence,a.people[1].personality.independence);
});
test('cuando faltan recursos el descontento puede causar desobediencia y parar producción',()=>{
 const s=createWorld(8),c=s.civilizations[0];
 for(const p of c.people){p.hunger=95;p.thirst=90;p.trust=3;p.health=55;p.age=30;p.personality.independence=.98;p.personality.sociability=.98;}
 c.policy={priority:'wood',civicPolicy:'coercion'};
 let logs=[];
 socialDay(s,c,()=>0,(...v)=>logs.push(v));
 assert.ok(c.people.some(p=>p.refusesWork));
 assert.ok(c.government.workRefusals>0);
 assert.ok(c.government.protests>0);
});
test('el consejo ciudadano puede sustituir a la IA sin fecha prefijada',()=>{
 const s=createWorld(17),c=s.civilizations[0];
 for(const p of c.people){p.hunger=90;p.thirst=90;p.trust=0;p.health=50;p.age=30;p.personality.independence=.99;p.personality.sociability=.99;}
 c.policy={priority:'wood',civicPolicy:'coercion'};
 for(let i=0;i<4;i++)socialDay(s,c,()=>0,()=>{});
 assert.equal(c.government.system,'council');
 advanceDay(s,{openai:{priority:'stone',reason:'Soy la IA'}},'api');
 assert.equal(c.lastDecision.source,'consejo');
 assert.notEqual(c.lastDecision.reason,'Soy la IA');
});
test('antes del puente nadie puede emigrar a la otra sociedad',()=>{
 const s=createWorld(66),[a,b]=s.civilizations;
 for(const p of a.people){p.trust=0;p.age=30;p.personality.risk=1}
 const initial=a.people.length;
 autonomousMigration(s,()=>0,()=>{},()=>100);
 assert.equal(a.people.length,initial);
 assert.equal(b.people.length,initial);
});
test('un ciudadano puede emigrar tras el contacto por condiciones comparativamente mejores',()=>{
 const s=createWorld(99),[a,b]=s.civilizations;
 s.bridge.status='complete';s.bridge.progress=1;for(const p of a.people){p.trust=0;p.age=30;p.health=100;p.happiness=10;p.personality.risk=1;}
 for(const p of b.people)p.happiness=100;
 autonomousMigration(s,()=>0,()=>{},()=>50);
 assert.ok(a.people.length<10);
 assert.ok(b.people.length>10);
 assert.ok(a.government.migrations>0);
});
test('las IA conocen el descontento pero no obtienen la información interna del vecino antes del contacto',()=>{
 const s=createWorld();
 assert.ok(summaryForAI(s,'openai').own.society);
 assert.equal(summaryForAI(s,'openai').other,null);
});
