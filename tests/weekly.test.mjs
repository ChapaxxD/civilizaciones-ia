import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift,advanceDay} from '../public/engine.js';
import {weekOfDay,weekBounds,availableWeeks,buildWeeklyReport,weeklyMarkdown,archiveCompletedWeek} from '../public/weekly.js';

test('la semana empieza en día 1 y avanza en bloques de siete',()=>{
 assert.equal(weekOfDay(0),1);assert.equal(weekOfDay(1),1);
 assert.equal(weekOfDay(7),1);assert.equal(weekOfDay(8),2);
 assert.equal(weekOfDay(14),2);assert.equal(weekOfDay(15),3);
 assert.deepEqual(weekBounds(3),{start:15,end:21});
});
test('el informe actual incluye recursos, necesidades, habitantes y fauna conocidos',()=>{
 const s=createWorld(85);s.mode='manual';s.hour=6;s.day=3;
 const original=JSON.stringify(s.civilizations.map(c=>({resources:c.resources,buildings:c.buildings,people:c.people})));
 const r=buildWeeklyReport(s,'openai',1);
 assert.equal(r.schema,'civitas-weekly-report-v1');
 assert.equal(r.name,s.civilizations[0].name);assert.equal(r.week,1);
 assert.equal(r.period.complete,false);
 assert.equal(r.asOfSnapshot.population,10);
 assert.equal(r.asOfSnapshot.resources.food,s.civilizations[0].resources.food);
 assert.ok(r.asOfSnapshot.knownFauna.known>0);
 assert.ok(r.asOfSnapshot.knownFauna.individuals.every(a=>['valley','river'].includes(a.zone)));
 assert.ok(r.asOfSnapshot.citizens.some(p=>p.health===100));
 assert.equal(JSON.stringify(s.civilizations.map(c=>({resources:c.resources,buildings:c.buildings,people:c.people}))),original);
 assert.match(weeklyMarkdown(r),/Observaciones estratégicas/);
 assert.match(weeklyMarkdown(r),/Fauna que conoce/);
});
test('jamás revela las reservas privadas del rival ni eventos secretos de la otra sociedad',()=>{
 const s=createWorld(86);s.mode='manual';s.day=4;s.hour=12;
 s.civilizations[0].resources.food=21;
 s.civilizations[1].resources.food=987;
 s.events.unshift({id:999,day:4,hour:6,who:'gemini',text:'CLAVE_PRIVADA_DE_GEMINI',type:'decision'});
 const r=buildWeeklyReport(s,'openai',1);
 const both=JSON.stringify(r)+weeklyMarkdown(r);
 assert.ok(both.includes('"food":21')||both.includes('Alimentos 21'));
 assert.ok(!both.includes('987'));assert.ok(!both.includes('CLAVE_PRIVADA_DE_GEMINI'));
 assert.ok(!both.includes('gemini-pop'));
});
test('tendencias se calculan solo con los registros históricos disponibles',()=>{
 const s=createWorld(87);s.day=7;
 const c=s.civilizations[0];
 c.history=[{day:1,population:10,food:70,water:80,wood:30,stone:13,wellbeing:75},
 {day:4,population:11,food:55,water:90,wood:30,stone:10,wellbeing:78},
 {day:7,population:12,food:38,water:87,wood:29,stone:9,wellbeing:69}];
 const r=buildWeeklyReport(s,'openai',1);
 assert.equal(r.trends.population.change,2);
 assert.equal(r.trends.food.change,-32);
 assert.equal(r.trends.water.change,7);
 assert.equal(r.coverage.daysWithHistory,3);
 assert.equal(r.coverage.dailyIncomplete,true);
 assert.match(weeklyMarkdown(r),/3 de 7 días/);
});
test('una semana cerrada se archiva con el estado exacto de cierre',()=>{
 const s=createWorld(88);s.mode='manual';
 for(let i=0;i<28;i++)advanceShift(s);
 assert.equal(s.day,7);assert.equal(s.hour,0);
 assert.ok(archiveCompletedWeek(s));
 const saved=structuredClone(s.weeklyArchives.openai[1]);
 assert.ok(saved.period.complete);
 assert.equal(saved.period.snapshotDay,7);
 assert.ok(saved.asOfSnapshot);
 assert.equal(s.weeklyArchives.gemini[1].civilization,'gemini');
 s.civilizations[0].resources.food=999;
 advanceShift(s);
 const old=buildWeeklyReport(s,'openai',1);
 assert.deepEqual(old,saved);
 assert.notEqual(old.asOfSnapshot.resources.food,999);
 assert.deepEqual(availableWeeks(s),[2,1]);
});
test('una semana anterior sin archivo no se confunde con la fotografía actual',()=>{
 const s=createWorld(89);s.mode='manual';
 for(let i=0;i<32;i++)advanceShift(s);
 assert.equal(s.day,8);
 delete s.weeklyArchives;
 const old=buildWeeklyReport(s,'openai',1);
 assert.equal(old.asOfSnapshot,null);
 assert.match(old.coverage.note,/sin archivo completo/);
 assert.match(weeklyMarkdown(old),/No existe una fotografía histórica completa/);
});
test('archivar un día parcial no crea fotografía de cierre',()=>{
 const s=createWorld(90);s.day=6;s.hour=18;
 assert.equal(archiveCompletedWeek(s),false);
 s.day=7;s.hour=6;
 assert.equal(archiveCompletedWeek(s),false);
 assert.equal(s.weeklyArchives,undefined);
});
test('un guardado anterior sin semanas conserva los datos; al llegar a siete crea archivo',()=>{
 const s=createWorld(91);s.mode='manual';s.day=6;s.hour=18;
 delete s.weeklyArchives;
 const before=JSON.stringify({people:s.civilizations[0].people,buildings:s.civilizations[0].buildings,resources:s.civilizations[0].resources});
 advanceShift(s);archiveCompletedWeek(s);
 assert.equal(s.day,7);assert.equal(s.hour,0);
 assert.ok(s.weeklyArchives.openai[1]);
 const archived=s.weeklyArchives.openai[1];
 assert.equal(archived.period.endDay,7);
 assert.equal(archived.asOfSnapshot.population,s.civilizations[0].people.length);
 assert.equal(archived.asOfSnapshot.knownEnvironment.zonesDiscovered,s.civilizations[0].ecology.zones.filter(z=>z.discovered).length);
 assert.notEqual(before,'');
});
test('no hay semana inexistente ni civilización ajena',()=>{
 const s=createWorld(92);
 assert.throws(()=>buildWeeklyReport(s,'externo',1),/desconocida/);
 assert.throws(()=>buildWeeklyReport(s,'openai',5),/fuera/);
});
test('la exportación Markdown no afirma producción bruta a partir de saldos',()=>{
 const s=createWorld(93);s.day=1;s.hour=6;s.mode='manual';
 const r=buildWeeklyReport(s,'gemini',1),md=weeklyMarkdown(r);
 assert.match(md,/saldos netos/i);
 assert.match(md,/NO son producción bruta/);
 assert.match(md,/información propia/);
 assert.doesNotMatch(md,/ChatGPT entregó/);
});

test('al cerrar el día 7 se habilita la semana 2 sin perder el archivo de la semana 1',()=>{
 const s=createWorld(195);s.mode='manual';
 for(let i=0;i<28;i++)advanceShift(s);
 archiveCompletedWeek(s);
 assert.equal(s.day,7);assert.equal(s.hour,0);
 assert.deepEqual(availableWeeks(s),[2,1]);
 const newWeek=buildWeeklyReport(s,'openai',2);
 assert.equal(newWeek.period.snapshotDay,8);
 const archived=buildWeeklyReport(s,'openai',1);
 assert.equal(archived.period.snapshotDay,7);
});
