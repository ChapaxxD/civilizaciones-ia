import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceDay,summaryForAI} from '../public/engine.js';
import {buildManualPrompt,parseManualJSON,validateManualDecision,manualNeeded,pendingManual} from '../public/manual.js';
import {beginBridge,advanceBridge} from '../public/contact.js';
const toContact=s=>{s.mode='manual';beginBridge(s,s.civilizations[0],()=>{});s.civilizations[0].people[0].role='builder';advanceBridge(s,()=>{});advanceBridge(s,()=>{});};

const sample={priority:'water',build:'well',stance:'isolation',reason:'Necesitamos asegurar el abastecimiento de agua.',requestWater:9};
test('el texto consultado incluye solo los datos autorizados de su civilización',()=>{
 const s=createWorld(7),promptA=buildManualPrompt(s,'openai'),promptB=buildManualPrompt(s,'gemini');
 assert.ok(promptA.includes(s.civilizations[0].name.toUpperCase()));assert.ok(promptB.includes(s.civilizations[1].name.toUpperCase()));
 assert.ok(promptA.includes('"other": null'));assert.ok(promptB.includes('"other": null'));
 assert.ok(promptA.includes('"day": 1'));
 assert.ok(!promptA.includes('"gemini-pop"'));
});
test('las decisiones JSON se validan y pueden venir en bloque de código',()=>{
 const d=parseManualJSON('```json\n'+JSON.stringify(sample)+'\n```');
 assert.equal(d.priority,'water');assert.equal(d.requestWater,9);assert.equal(d.offerFood,0);
 assert.equal(d.acceptAid,true);assert.equal(d.civicPolicy,'none');
});
test('no aceptar respuestas incompletas o recursos negativos',()=>{
 assert.throws(()=>parseManualJSON('Atender el agua'),'objeto JSON');
 assert.throws(()=>validateManualDecision({priority:'water',build:'well',stance:'isolation'}),'reason');
 assert.throws(()=>validateManualDecision({...sample,donateFood:-7}),'entero');
 assert.throws(()=>validateManualDecision({...sample,stance:'annex'}),'stance');
});
test('el turno manual mantiene pendientes independientes hasta reunir todas las decisiones',()=>{
 const s=createWorld(22);s.mode='manual';
 assert.equal(manualNeeded(s).length,2);
 const pending=pendingManual(s);
 pending.decisions.openai=validateManualDecision(sample);
 assert.equal(Object.keys(pendingManual(s).decisions).length,1);
 pending.decisions.gemini=validateManualDecision({...sample,priority:'farmer'});
 advanceDay(s,pending.decisions,'manual');
 assert.equal(s.day,1);assert.equal(s.civilizations[0].lastDecision.source,'manual');
 assert.equal(s.civilizations[1].lastDecision.source,'manual');
 assert.equal(pendingManual(s).day,2);
 assert.deepEqual(pendingManual(s).decisions,{});
});
test('no se requiere respuesta de gobiernos caídos ni pueblos extintos',()=>{
 const s=createWorld();
 s.civilizations[0].government.system='council';
 assert.deepEqual(manualNeeded(s),['gemini']);
 s.civilizations[1].people.length=0;
 assert.deepEqual(manualNeeded(s),[]);
});
test('después del contacto solo se conoce el mensaje y solicitudes públicas del vecino',()=>{
 const s=createWorld();toContact(s);
 const prompt=buildManualPrompt(s,'openai');
 const obj=summaryForAI(s,'openai');
 assert.ok(obj.other!==null);assert.equal(obj.other.resources,undefined);
 assert.ok(prompt.includes('"lastPublicAidRequest"'));
});
test('ChatGPT y Gemini conocen el mismo límite explícito para mensajes largos',()=>{
 const s=createWorld(135);
 for(const id of ['openai','gemini']){
  const prompt=buildManualPrompt(s,id);
  assert.match(prompt,/LÍMITE ESTRICTO de message: máximo 1200 caracteres/);
  assert.equal(summaryForAI(s,id).messageCharacterLimit,1200);
 }
});
test('el editor manual acepta exactamente 1200 caracteres y rechaza el exceso sin truncar',()=>{
 const d={...sample,message:'A'.repeat(1200)};
 const normalized=validateManualDecision(d);
 assert.equal(normalized.message.length,1200);
 assert.equal(normalized.message,d.message);
 assert.throws(()=>validateManualDecision({...d,message:'B'.repeat(1201)}),/supera el máximo de 1200 caracteres/);
 assert.throws(()=>parseManualJSON(JSON.stringify({...d,message:'C'.repeat(1201)})),/supera el máximo/);
});


test('el JSON manual no acepta coerciones de tipos en cantidades ni booleanos',()=>{
 for(const value of ['9',true,false,null,9.5,-1,26]){
  assert.throws(()=>validateManualDecision({...sample,requestFood:value}),/requestFood debe ser un entero/);
 }
 assert.throws(()=>validateManualDecision({...sample,acceptAid:'false'}),/acceptAid debe ser booleano/);
 assert.throws(()=>validateManualDecision({...sample,acceptAid:0}),/acceptAid debe ser booleano/);
});

test('objective debe ser texto y respetar el límite sin truncamiento silencioso',()=>{
 assert.throws(()=>validateManualDecision({...sample,objective:{plan:'expandir'}}),/objective debe ser texto/);
 assert.throws(()=>validateManualDecision({...sample,objective:'x'.repeat(481)}),/objective supera el máximo/);
 assert.equal(validateManualDecision({...sample,objective:'x'.repeat(480)}).objective.length,480);
});

test('la validación estricta conserva valores JSON válidos y aplica defaults solo a campos omitidos',()=>{
 const d=validateManualDecision({...sample,requestFood:9,acceptAid:false,objective:'Plan de abastecimiento'});
 assert.equal(d.requestFood,9);
 assert.equal(d.acceptAid,false);
 assert.equal(d.objective,'Plan de abastecimiento');
 assert.equal(validateManualDecision(sample).requestFood,0);
 assert.equal(validateManualDecision(sample).acceptAid,true);
});
