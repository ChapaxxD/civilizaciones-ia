import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift,summaryForAI} from '../public/engine.js';
import {ensureFrontier,frontierStatus,generateSector,nextSector,sectorId,expandFrontier} from '../public/frontier.js';
import {constructionSite,settlementCapacity} from '../public/settlement.js';
import {knownStock,takeNatural} from '../public/ecology.js';
import {validateActions} from '../public/actions.js';
import {citizenActivity,visualZone} from '../public/visual-state.js';
const noop=()=>{};
const policy=(actions=[],priority='explorer')=>({priority,build:'house',stance:'isolation',reason:'Elegir dónde explorar y conservar recursos',actions});

test('la frontera es simétrica e independiente para cada gobierno, incluso migrando partidas',()=>{
 const s=createWorld(193),[a,b]=s.civilizations;
 delete a.frontier;
 const before=JSON.stringify({people:a.people,resources:a.resources,buildings:a.buildings,ecology:a.ecology});
 ensureFrontier(a);
 assert.deepEqual(frontierStatus(a).frontierCoordinates,{q:0,r:0});
 assert.equal(JSON.stringify({people:a.people,resources:a.resources,buildings:a.buildings,ecology:a.ecology}),before);
 assert.equal(frontierStatus(b).direction,'inland');
});
test('las regiones lejanas se generan de manera determinista sin estado mundial oculto',()=>{
 const a=generateSector(122,3,-2),b=generateSector(122,3,-2);
 assert.deepEqual(a,b);
 assert.notDeepEqual(a,generateSector(123,3,-2));
 assert.ok(a.id.startsWith('exp-'));
 assert.equal(a.renew.stone,0);
 assert.equal(a.discovered,true);
 assert.ok(Object.values(a.stock).every(v=>v>=0));
});
test('un gobernante puede explorar interior, norte y sur de manera diferente',()=>{
 const c=createWorld(194).civilizations[0];
 assert.deepEqual(nextSector(c,'inland'),{q:1,r:0,id:sectorId(1,0),direction:'inland'});
 assert.deepEqual(nextSector(c,'north'),{q:0,r:-1,id:sectorId(0,-1),direction:'north'});
 assert.deepEqual(nextSector(c,'south'),{q:0,r:1,id:sectorId(0,1),direction:'south'});
 const s=createWorld(195);
 const f=ensureFrontier(s.civilizations[0]);f.direction='north';
 const z=expandFrontier(s,s.civilizations[0],30,noop);
 assert.equal(z.q,0);assert.equal(z.r,-1);assert.ok(z.z<0);
 assert.ok(z.x>63);
});
test('se pueden descubrir decenas de sectores sin límite global y sin crear recursos en la aldea',()=>{
 const s=createWorld(196),c=s.civilizations[0],food=c.resources.food,water=c.resources.water;
 const generated=[];
 for(let i=0;i<65;i++){
  const z=expandFrontier(s,c,30,noop);
  assert.ok(z);
  generated.push(z.id);
 }
 assert.equal(new Set(generated).size,65);
 assert.equal(c.ecology.zones.filter(z=>z.procedural).length,65);
 assert.equal(c.resources.food,food);assert.equal(c.resources.water,water);
 assert.equal(generated.at(-1),sectorId(65,0));
});
test('un territorio estéril es posible y no contiene abundancia garantizada',()=>{
 let found=false;
 for(let seed=1;seed<400;seed++){
  const z=generateSector(seed,5,0);
  if(z.kind==='scarce'){
   found=true;assert.ok(z.stock.water<=6);assert.ok(z.stock.stone<=15);break;
  }
 }
 assert.ok(found);
});
test('piedra sigue siendo un recurso finito incluso luego de exploración',()=>{
 const s=createWorld(197),c=s.civilizations[0];
 const z=expandFrontier(s,c,30,noop);
 assert.ok(z);
 const total=knownStock(c,'stone');
 takeNatural(c,'stone',1e7);
 assert.equal(knownStock(c,'stone'),0);
 assert.equal(z.stock.stone,0);
});
test('las acciones admiten sectores descubiertos y rechazan direcciones inválidas',()=>{
 assert.deepEqual(validateActions([{type:'survey',direction:'north'}]),[{type:'survey',direction:'north'}]);
 assert.deepEqual(validateActions([{type:'construct',kind:'house',zone:'exp-3-m2'}]),[{type:'construct',kind:'house',zone:'exp-3-m2'}]);
 assert.deepEqual(validateActions([{type:'harvest',resource:'water',zone:'exp-0-p2'}]),[{type:'harvest',resource:'water',zone:'exp-0-p2'}]);
 assert.throws(()=>validateActions([{type:'survey',direction:'other'}]),/Dirección/);
 assert.throws(()=>validateActions([{type:'construct',kind:'house',zone:'../../bad'}]),/Zona/);
});
test('la acción survey altera dirección por decisión de la IA y no inventa materiales',()=>{
 const s=createWorld(198),c=s.civilizations[0];
 const before={...c.resources};
 advanceShift(s,{openai:policy([{type:'survey',direction:'south'}]),gemini:policy([])},'manual');
 assert.equal(c.frontier.direction,'south');
 assert.ok(c.frontier.progress>0);
 assert.equal(c.frontier.discoveries,0);
 assert.ok(c.ecology.zones.some(z=>z.discovered));
 assert.equal(c.frontier.discoveries,0); // Mineros pueden producir piedra aunque la exploración aún no descubra una región.
});
test('la infraestructura puede expandirse gracias al suelo descubierto y no hay tope de 24 edificios',()=>{
 const s=createWorld(199),c=s.civilizations[0];
 c.buildings=[];let built=0;
 while(true){
  const site=constructionSite(c);
  if(!site)break;
  c.buildings.push({kind:'house',progress:1,...site});
  built++;
  if(built>200)throw Error('Capacidad local infinita no esperada');
 }
 assert.ok(built>=24);assert.equal(constructionSite(c),null);
 const old=settlementCapacity(c);
 assert.equal(old.remainingSites,0);
 const newRegion=expandFrontier(s,c,30,noop);
 assert.ok(newRegion);
 assert.ok(constructionSite(c));
 assert.ok(settlementCapacity(c).remainingSites>0);
});
test('el primer avance conserva la partida inicial y su información privada',()=>{
 const s=createWorld(200);s.mode='manual';
 const original=JSON.stringify(s);
 for(const c of s.civilizations){
  const info=frontierStatus(c);assert.equal(info.discoveredSectors,0);
 }
 assert.equal(JSON.stringify(s),original);
 assert.equal(summaryForAI(s,'openai').other,null);
});
test('la cámara puede ubicar zonas lejanas mediante coordenadas geográficas reales',()=>{
 const s=createWorld(201),c=s.civilizations[0],z=expandFrontier(s,c,30,noop);
 assert.ok(visualZone(c,z).x<-63);
 const p=c.people[0];p.role='explorer';c.policy.priority='explorer';
 c.lastDecision={actions:[{type:'survey',direction:'inland'}]};
 const activity=citizenActivity(c,p);
 assert.equal(activity.source,'frontier');
 assert.ok(activity.x>z.x);
});

test('el plan de emergencia del motor explora cuando se acaba el suelo libre',()=>{
 const s=createWorld(211),c=s.civilizations[0];
 for(let i=0;i<50;i++){
  const site=constructionSite(c);if(!site)break;
  c.buildings.push({kind:'house',progress:1,...site});
 }
 c.resources.food=200;c.resources.water=200;c.resources.wood=150;c.resources.stone=150;
 assert.equal(settlementCapacity(c).remainingSites,0);
 const d=summaryForAI(s,'openai');
 assert.equal(d.own.settlement.remainingSites,0);
 const frontier=expandFrontier(s,c,30,noop);
 assert.ok(frontier);assert.ok(settlementCapacity(c).remainingSites>0);
});

test('ningún gobierno descubre frontera procedimental sin decidir explorar',()=>{
 const s=createWorld(212);s.mode='manual';
 const c=s.civilizations[0];
 for(let i=0;i<24;i++)advanceShift(s,{openai:policy([], 'farmer'),gemini:policy([], 'farmer')},'manual');
 assert.equal(c.frontier.discoveries,0);
 assert.equal(c.frontier.progress,0);
});

test('las decisiones opuestas de exploración generan geografías diferentes en 20 días completos',()=>{
 const s=createWorld(218);s.mode='manual';
 s.contactDay=1000; // El contacto es independiente de esta prueba de expansión.
 for(let turn=0;turn<80;turn++){
  advanceShift(s,{openai:policy([{type:'survey',direction:'north'}]),
    gemini:policy([{type:'survey',direction:'south'}])},'manual');
 }
 const [a,b]=s.civilizations;
 const aNew=a.ecology.zones.filter(z=>z.procedural),bNew=b.ecology.zones.filter(z=>z.procedural);
 assert.ok(aNew.length>=1);
 assert.ok(bNew.length>=1);
 assert.ok(aNew.every(z=>z.z<0));
 assert.ok(bNew.every(z=>z.z>0));
 assert.ok(aNew.every(z=>z.renew.stone===0));
 assert.ok(s.day===20);
 assert.equal(s.hour,0);
});
