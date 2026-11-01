import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift} from '../public/engine.js';
import {constructionStage,progressPercent,citizenActivity,timeOfDay,sceneWorkSites,visualStock,visualZone,sceneFacts,citizenRoute} from '../public/visual-state.js';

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
 assert.equal(citizenActivity(c,worker).x,19);
 c.buildings.at(-1).progress=1;
 assert.equal(citizenActivity(c,worker).x,18);
 assert.equal(citizenActivity(c,worker).z,8);
});
test('explorar sigue el siguiente bioma desconocido y recolectar requiere lugar descubierto',()=>{
 const c=createWorld(119).civilizations[0],p=c.people[0];p.role='explorer';c.policy.priority='explorer';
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
test('la vista de fauna cuenta solo individuos vivos conocidos, sin cambiar el juego',()=>{
 const s=createWorld(),before=JSON.stringify(s);
 const facts=sceneFacts(s.civilizations[0]);
 const expected=s.civilizations[0].fauna.filter(a=>a.health>0&&
  (a.status!=='wild'||s.civilizations[0].ecology.zones.some(z=>z.id===a.zone&&z.discovered))).length;
 assert.equal(facts.animals,expected);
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

test('si una fuente se agota, el trabajador no simula una extracción imposible',()=>{
 const s=createWorld(502),c=s.civilizations[0],p=c.people[0];p.role='stone';
 for(const z of c.ecology.zones)z.stock.stone=0;
 const d=citizenActivity(c,p),facts=sceneFacts(c);
 assert.equal(d.work,false);assert.equal(d.source,'depleted');
 assert.equal(facts.assignments.stone||0,0);
 assert.ok(facts.inactive.withoutTask>=1);
});
test('una fuente se elige conforme al mismo orden de reservas que usa el motor',()=>{
 const c=createWorld(503).civilizations[0],p=c.people[0];p.role='wood';
 assert.equal(citizenActivity(c,p).source,'natural');
 assert.equal(citizenActivity(c,p).zoneId,'valley');
 c.ecology.zones.find(z=>z.id==='valley').stock.wood=0;
 assert.equal(citizenActivity(c,p).zoneId,'river');
 c.ecology.zones.find(z=>z.id==='forest').discovered=true;
 c.ecology.zones.find(z=>z.id==='river').stock.wood=0;
 assert.equal(citizenActivity(c,p).zoneId,'forest');
});
test('el mapa no representa una extracción dirigida si no queda materia disponible',()=>{
 const c=createWorld(504).civilizations[0],p=c.people[0];p.role='wood';
 c.lastDecision={actions:[{type:'harvest',resource:'wood',zone:'river'}]};
 c.ecology.zones.find(z=>z.id==='river').stock.wood=0;
 assert.equal(citizenActivity(c,p).source,'natural');
 assert.equal(citizenActivity(c,p).zoneId,'valley');
});
test('los recursos se convierten a bandas visuales sin modificar las cantidades',()=>{
 assert.deepEqual(visualStock(0),{value:0,level:0,label:'Agotado'});
 assert.equal(visualStock(10).level,1);
 assert.equal(visualStock(100).level,5);
 assert.equal(visualStock(200).level,6);
 const c=createWorld(505).civilizations[0],before=JSON.stringify(c);
 const facts=sceneFacts(c);
 assert.equal(facts.resources.food.value,c.resources.food);
 assert.equal(facts.resources.water.value,c.resources.water);
 assert.equal(JSON.stringify(c),before);
});
test('la vegetación y la cantera reflejan proporciones reales de sus zonas conocidas',()=>{
 const c=createWorld(506).civilizations[0],z=c.ecology.zones[0];
 z.stock.wood=0;z.stock.stone=z.max.stone*.5;
 const visual=visualZone(c,z);
 assert.equal(visual.wood,0);
 assert.equal(visual.stone,.5);
 assert.equal(visual.x,-Math.abs(z.x));
});
test('dos obras abiertas reparten constructores y las rutas corresponden a los sitios reales',()=>{
 const c=createWorld(507).civilizations[0];
 c.buildings.push({kind:'house',progress:.3,x:-17,z:0});
 c.buildings.push({kind:'well',progress:.4,x:-25,z:8});
 c.people[0].role='builder';c.people[1].role='builder';
 const a=citizenRoute(c,c.people[0]),b=citizenRoute(c,c.people[1]);
 assert.equal(a.active,true);assert.equal(b.active,true);
 assert.equal(a.destination.x,-17);assert.equal(b.destination.x,-25);
 assert.equal(a.origin.x,-17.8);
});
test('protestas, negativa, menores y ausencia de obra no se contabilizan como producción',()=>{
 const c=createWorld(508).civilizations[0];const p=c.people[0];
 p.role='builder';
 assert.equal(citizenActivity(c,p).work,false);
 p.role='farmer';p.civicAction='protest';
 assert.equal(citizenActivity(c,p).work,false);
 p.civicAction='refuse';
 assert.equal(citizenActivity(c,p).work,false);
 p.civicAction='work';p.role='child';
 assert.equal(citizenActivity(c,p).work,false);
});
test('la proyección visual completa no modifica ninguna población ni guardado antiguo',()=>{
 const s=createWorld(509),c=s.civilizations[0];
 delete c.fauna;delete c.lastTurnReport;
 const before=JSON.stringify(s);
 for(const civil of s.civilizations){
  sceneFacts(civil);for(const p of civil.people)citizenRoute(civil,p);
 }
 assert.equal(JSON.stringify(s),before);
});

test('solo el trabajador asignado a una recolección especial va a esa zona',()=>{
 const c=createWorld(530).civilizations[0];
 c.people[0].role='wood';c.people[1].role='wood';
 c.lastDecision={actions:[{type:'harvest',resource:'wood',zone:'river'}]};
 const first=citizenActivity(c,c.people[0]),second=citizenActivity(c,c.people[1]);
 assert.equal(first.zoneId,'river');assert.equal(first.source,'ordered');
 assert.equal(second.zoneId,'valley');assert.equal(second.source,'natural');
});
test('recolectar alimentos silvestres no muestra un cultivo ficticio',()=>{
 const c=createWorld(531).civilizations[0];
 c.people.forEach(p=>{p.role='water';});
 c.people[0].role='farmer';
 c.lastDecision={actions:[{type:'harvest',resource:'food',zone:'river'}]};
 const d=citizenActivity(c,c.people[0]);
 assert.equal(d.source,'ordered');assert.equal(d.zoneId,'river');
 const scene=sceneFacts(c);
 assert.equal(scene.fieldWorkers,0);
 assert.equal(scene.assignments.farmer,1);
 assert.ok(sceneWorkSites(c).some(x=>x.text.includes('Recolección silvestre')));
});
test('encuentro animal dirigido a un individuo conocido solo moviliza a un explorador',()=>{
 const c=createWorld(532).civilizations[0];
 const a=c.fauna.find(x=>x.species==='goat'&&x.zone==='valley');
 c.people[0].role='explorer';c.people[1].role='explorer';
 c.lastDecision={actions:[{type:'animal',animalId:a.id,verb:'help'}]};
 const chosen=citizenActivity(c,c.people[0]);
 const other=citizenActivity(c,c.people[1]);
 assert.equal(chosen.name,'animal');assert.equal(chosen.animalId,a.id);
 assert.equal(chosen.verb,'help');assert.equal(chosen.x,a.x);
 assert.equal(other.name,'explorer');
 assert.equal(sceneFacts(c).assignments.animal,1);
});
test('un animal desconocido no provoca una ruta de encuentro artificial',()=>{
 const c=createWorld(533).civilizations[0];
 const a=c.fauna.find(x=>x.species==='wolf');
 c.people[0].role='explorer';
 c.lastDecision={actions:[{type:'animal',animalId:a.id,verb:'help'}]};
 const route=citizenRoute(c,c.people[0]);
 assert.equal(route.activity.name,'explorer');
 assert.equal(route.activity.animalId,undefined);
});
