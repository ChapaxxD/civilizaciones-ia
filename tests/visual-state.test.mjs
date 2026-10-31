import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift} from '../public/engine.js';
import {constructionStage,progressPercent,citizenActivity,timeOfDay,animalWorldTypes,sceneWorkSites} from '../public/visual-state.js';

test('las etapas visuales corresponden al avance físico, sin inventar edificios',()=>{
 assert.equal(constructionStage(0),'foundation');
 assert.equal(constructionStage(.20),'foundation');
 assert.equal(constructionStage(.4),'frame');
 assert.equal(constructionStage(.60),'shell');
 assert.equal(constructionStage(.95),'finishing');
 assert.equal(constructionStage(1),'complete');
 assert.equal(progressPercent(.65),65);
 assert.equal(progressPercent(-1),0);
});
test('el constructor se dirige a una obra real pendiente, no a un decorado',()=>{
 const s=createWorld(103),c=s.civilizations[0],worker=c.people[0];
 worker.role='builder';
 c.buildings.push({kind:'well',progress:.4,x:-19,z:-7});
 const dest=citizenActivity(c,worker);
 assert.equal(dest.x,19);assert.equal(dest.z,-7);assert.equal(dest.name,'builder');
 assert.equal(dest.work,true);
});
test('un trabajador de agua utiliza un pozo completado y no uno sin terminar',()=>{
 const c=createWorld(110).civilizations[0],worker=c.people[0];
 worker.role='water';
 c.buildings.push({kind:'well',progress:.6,x:-18,z:8});
 assert.equal(citizenActivity(c,worker).x,9);
 c.buildings.at(-1).progress=1;
 assert.equal(citizenActivity(c,worker).x,18);
 assert.equal(citizenActivity(c,worker).z,8);
});
test('explorar sigue el siguiente bioma desconocido y recolectar requiere lugar descubierto',()=>{
 const c=createWorld(119).civilizations[0],p=c.people[0];p.role='explorer';
 const first=citizenActivity(c,p);
 assert.equal(first.x,42);
 c.ecology.zones.find(z=>z.id==='forest').discovered=true;
 assert.equal(citizenActivity(c,p).x,53);
 p.role='wood';
 c.lastDecision={actions:[{type:'harvest',resource:'wood',zone:'river'}]};
 assert.equal(citizenActivity(c,p).source,'ordered');
 c.lastDecision={actions:[{type:'harvest',resource:'wood',zone:'frontier'}]};
 assert.notEqual(citizenActivity(c,p).source,'ordered');
});
test('un ciudadano que protesta o descansa no aparece trabajando',()=>{
 const c=createWorld(127).civilizations[0],p=c.people[0];
 p.role='farmer';p.civicAction='protest';
 assert.equal(citizenActivity(c,p).work,false);
 p.civicAction='refuse';
 assert.equal(citizenActivity(c,p).name,'rest');
 p.civicAction='work';p.role='child';
 assert.equal(citizenActivity(c,p).work,false);
});
test('las fases del día reflejan las horas simuladas y no alteran el juego',()=>{
 const s=createWorld();
 const before=JSON.stringify(s);
 assert.equal(timeOfDay({...s,hour:0}),'night');
 assert.equal(timeOfDay({...s,hour:6}),'morning');
 assert.equal(timeOfDay({...s,hour:12}),'afternoon');
 assert.equal(timeOfDay({...s,hour:18}),'night');
 assert.equal(JSON.stringify(s),before);
});
test('los animales gráficos no alteran el motor ecológico',()=>{
 const s=createWorld(),before=JSON.stringify(s);
 const mapping=animalWorldTypes();
 assert.ok(mapping.forest.includes('wolf'));
 assert.ok(mapping.frontier.includes('goat'));
 assert.equal(JSON.stringify(s),before);
});
test('partida del día 5 conserva recursos, progreso y fecha al activar capa visual',()=>{
 const s=createWorld(134);s.mode='manual';
 for(let i=0;i<17;i++)advanceShift(s);
 const before=JSON.stringify(s);
 for(const c of s.civilizations){
  for(const b of c.buildings)constructionStage(b.progress);
  for(const p of c.people)citizenActivity(c,p);
 }
 assert.equal(JSON.stringify(s),before);
 assert.equal(s.hour,6);
});

test('las etiquetas de obras corresponden a progresos reales de los edificios',()=>{
 const s=createWorld(222),c=s.civilizations[0];
 c.buildings.push({kind:'well',progress:.4,x:-23,z:4});
 const old=JSON.stringify(s);
 const labels=sceneWorkSites(c),building=labels.find(x=>x.type==='building'&&x.index===c.buildings.length-1);
 assert.ok(building);
 assert.match(building.text,/Pozo 40%/);
 assert.equal(building.x,-23);assert.equal(building.z,4);
 assert.equal(JSON.stringify(s),old);
});
test('las etiquetas de actividad no cuentan a ciudadanos en protesta ni menores',()=>{
 const s=createWorld(225),c=s.civilizations[0];
 for(const p of c.people){p.role='farmer';p.civicAction='protest';}
 const labels=sceneWorkSites(c);
 assert.ok(!labels.some(x=>x.type==='activity'&&x.text.includes('Cultivo')));
 c.people[0].civicAction='work';
 let next=sceneWorkSites(c);
 assert.ok(next.some(x=>x.type==='activity'&&x.text.includes('Cultivo')));
 c.people[0].role='child';
 next=sceneWorkSites(c);
 assert.ok(!next.some(x=>x.type==='activity'&&x.text.includes('Cultivo')));
});
test('los marcadores físicos respetan el lado geográfico de cada pueblo',()=>{
 const s=createWorld(226);
 for(const c of s.civilizations)c.people[0].role='water';
 const west=sceneWorkSites(s.civilizations[0]).filter(x=>x.type==='activity');
 const east=sceneWorkSites(s.civilizations[1]).filter(x=>x.type==='activity');
 assert.ok(west.every(x=>x.x<0));
 assert.ok(east.every(x=>x.x>0));
});
