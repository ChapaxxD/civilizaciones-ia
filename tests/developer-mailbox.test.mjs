import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift,summaryForAI} from '../public/engine.js';
import {validateManualDecision,buildManualPrompt,parseManualJSON} from '../public/manual.js';
import {ensureMailbox,submitDeveloperNote,reviewDeveloperNote,developerReceipts,mailboxSummary,
 validateDeveloperNote,NOTE_LIMITS} from '../public/developer-mailbox.js';

const note={type:'limitation',title:'Transporte hacia cantera distante',
 detail:'Mis trabajadores conocen piedra, pero no existe todavía una cadena de transporte físicamente simulada.',
 proposal:'Considerar caminos, carros, tiempo y coste de traslado.'};
const order=(developerNote)=>({priority:'farmer',build:'farm',stance:'isolation',
 reason:'Mantener el agua y los alimentos',developerNote});

test('ambos gobiernos reciben la posibilidad del buzón incluso antes del contacto',()=>{
 const s=createWorld(601);
 for(const id of ['openai','gemini']){
  const prompt=buildManualPrompt(s,id);
  assert.match(prompt,/BUZÓN DEL DESARROLLADOR/);
  assert.match(prompt,/developerNote/);
  const summary=summaryForAI(s,id);
  assert.equal(summary.contactEnabled,false);
  assert.equal(summary.developerMailbox.available,true);
  assert.deepEqual(summary.developerMailbox.reviewReceipts,[]);
  assert.equal(summary.developerMailbox.private,true);
 }
});
test('nota validada en modo manual y categoría independiente de la diplomacia',()=>{
 const d=validateManualDecision(order(note));
 assert.deepEqual(d.developerNote,note);
 assert.equal(d.message,'');
 assert.deepEqual(parseManualJSON(JSON.stringify(order(note))).developerNote,note);
 assert.equal(validateManualDecision(order(null)).developerNote,null);
});
test('una nota voluntaria no da recursos, no crea edificios y no afecta las leyes',()=>{
 const s=createWorld(602);s.mode='manual';
 const control=createWorld(602);control.mode='manual';
 const commands={openai:order(note),gemini:order(null)};
 const controlCommands={openai:order(null),gemini:order(null)};
 advanceShift(s,commands,'manual');advanceShift(control,controlCommands,'manual');
 assert.deepEqual(s.civilizations[0].resources,control.civilizations[0].resources);
 assert.deepEqual(s.civilizations[0].buildings,control.civilizations[0].buildings);
 assert.deepEqual(s.civilizations[0].people,control.civilizations[0].people);
 assert.equal(s.developerInbox.length,1);
 assert.equal(s.developerInbox[0].from,'openai');
 assert.equal(s.developerInbox[0].status,'pending');
 assert.equal(s.developerInbox[0].title,note.title);
 assert.equal(s.developerInbox[0].day,1);
 assert.equal(s.developerInbox[0].hour,6);
 assert.equal(s.messages.length,0);
});
test('ningún informe de un gobierno revela el buzón del rival',()=>{
 const s=createWorld(603);s.mode='manual';
 advanceShift(s,{openai:order(note),gemini:order({...note,title:'Informe exclusivo de Gemini'})},'manual');
 const a=summaryForAI(s,'openai'),b=summaryForAI(s,'gemini');
 assert.ok(a.developerMailbox.reviewReceipts.some(x=>x.title===note.title));
 assert.ok(!JSON.stringify(a).includes('Informe exclusivo de Gemini'));
 assert.ok(!JSON.stringify(b).includes(note.title));
 assert.equal(a.other,null);assert.equal(b.other,null);
});
test('revisión y respuesta del desarrollador regresan solo al autor',()=>{
 const s=createWorld(604),a=s.civilizations[0];
 const entry=submitDeveloperNote(s,a,note);
 const before=JSON.stringify({resources:s.civilizations.map(c=>c.resources),people:s.civilizations.map(c=>c.people)});
 const saved=reviewDeveloperNote(s,entry.id,'considering','Estoy evaluando agregar transporte y almacenamiento a distancia.');
 assert.equal(saved.status,'considering');
 assert.equal(developerReceipts(s,'openai')[0].reply,saved.reply);
 assert.deepEqual(developerReceipts(s,'gemini'),[]);
 assert.equal(JSON.stringify({resources:s.civilizations.map(c=>c.resources),people:s.civilizations.map(c=>c.people)}),before);
 assert.equal(mailboxSummary(s).pending,0);
 assert.equal(mailboxSummary(s).fromOpenAI,1);
});
test('guardado antiguo sin buzón migra sin reiniciar ni borrar sus edificios',()=>{
 const s=createWorld(605),before=structuredClone(s.civilizations);
 delete s.developerInbox;delete s.developerNoteId;
 ensureMailbox(s);
 assert.deepEqual(s.developerInbox,[]);
 assert.deepEqual(s.civilizations,before);
 const entry=submitDeveloperNote(s,s.civilizations[1],note);
 const restored=JSON.parse(JSON.stringify(s));
 assert.equal(restored.developerInbox[0].id,entry.id);
 assert.equal(restored.developerInbox[0].from,'gemini');
});
test('errores de estructura y excesos se rechazan sin recortar el mensaje',()=>{
 assert.throws(()=>validateDeveloperNote('solo texto'),/objeto/);
 assert.throws(()=>validateDeveloperNote({...note,type:'secret'}),/developerNote.type/);
 assert.throws(()=>validateDeveloperNote({...note,title:'X'.repeat(NOTE_LIMITS.title+1)}),/supera el máximo/);
 assert.throws(()=>validateManualDecision(order({...note,detail:'X'.repeat(NOTE_LIMITS.detail+1)})),/supera el máximo/);
 assert.throws(()=>reviewDeveloperNote(createWorld(606),'dev-100','pending','Hola'),/No se encontró/);
});
test('propuesta libre puede omitirse y no genera mensajes artificiales',()=>{
 const s=createWorld(607);s.mode='manual';
 for(let i=0;i<8;i++)advanceShift(s,{openai:order(null),gemini:order(null)},'manual');
 assert.equal(s.developerInbox.length,0);
 assert.equal(s.developerNoteId,1);
});
test('un gobierno que mantiene su estrategia no repite sus sugerencias anteriores',()=>{
 const s=createWorld(608);s.mode='manual';
 advanceShift(s,{openai:order(note),gemini:order(null)},'manual');
 const n=s.developerInbox.length;
 const c=s.civilizations[0],old=c.lastDecision;
 assert.deepEqual(old.developerNote,note);
 // A subsequent turn without a note must not copy a previous report.
 advanceShift(s,{openai:order(null),gemini:order(null)},'manual');
 assert.equal(s.developerInbox.length,n);
});

test('el desarrollador puede marcar la primera mejora como implementada sin modificar recursos',()=>{
 const s=createWorld(756),c=s.civilizations[0];
 const entry=submitDeveloperNote(s,c,{type:'improvement',title:'Priorizar obras',
  detail:'Quiero terminar una granja antes que las demás.',proposal:'Acción work_on'});
 const before={...c.resources};
 const out=reviewDeveloperNote(s,entry.id,'implemented','Se habilitó work_on con buildingId y se corrigió el progreso fraccionario.');
 assert.equal(out.status,'implemented');
 assert.equal(developerReceipts(s,'openai')[0].status,'implemented');
 assert.equal(developerReceipts(s,'gemini').length,0);
 assert.deepEqual(c.resources,before);
});
