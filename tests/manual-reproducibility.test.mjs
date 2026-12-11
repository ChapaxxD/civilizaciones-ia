import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift} from '../public/engine.js';
import {pendingManual,validateManualDecision,manualNeeded} from '../public/manual.js';
import {isValidSaveState} from '../public/save-validation.js';

const decision=(priority,reason)=>validateManualDecision({
  priority,build:'farm',stance:'isolation',reason,
  actions:[],offerFood:0,offerWood:0,requestFood:0,requestWater:0,
  donateFood:0,donateWater:0,acceptAid:true
});

test('a pending manual government decision survives JSON export and import, then both execute on the same shift',()=>{
  const initial=createWorld(34791);
  initial.mode='manual';
  assert.deepEqual(manualNeeded(initial),['openai','gemini']);

  const first=decision('water','Preservar reservas de agua.');
  pendingManual(initial).decisions.openai=first;
  assert.equal(isValidSaveState(initial),true);

  // Equivalent to the browser export and parse stage, without trusting the file.
  const exported=JSON.stringify(initial);
  const imported=JSON.parse(exported);
  assert.equal(isValidSaveState(imported),true);
  assert.equal(imported.seed,34791);
  assert.equal(imported.day,0);
  assert.equal(imported.hour,0);
  assert.deepEqual(Object.keys(imported.manual.decisions),['openai']);
  assert.deepEqual(imported.manual.decisions.openai,JSON.parse(JSON.stringify(first)));
  assert.deepEqual(imported.manual.decisions,JSON.parse(JSON.stringify(initial.manual.decisions)));

  imported.manual.decisions.gemini=decision('farmer','Mantener la producción de alimentos.');
  assert.deepEqual(Object.keys(imported.manual.decisions).sort(),['gemini','openai']);
  const pending={...pendingManual(imported).decisions};
  advanceShift(imported,pending,'manual');
  assert.equal(imported.day,0); // The day advances only after the fourth six-hour shift.
  assert.equal(imported.hour,6);
  assert.equal(imported.civilizations[0].lastDecision.source,'manual');
  assert.equal(imported.civilizations[1].lastDecision.source,'manual');
  assert.equal(imported.civilizations[0].lastDecision.reason,first.reason);
  assert.equal(isValidSaveState(imported),true);
});

test('a malformed pending decision in an exported world is rejected before import',()=>{
  const state=createWorld(34791);
  state.mode='manual';
  pendingManual(state).decisions.openai=decision('water','Cuidar el agua.');
  const candidate=JSON.parse(JSON.stringify(state));
  candidate.manual.decisions.openai.requestWater='9';
  assert.equal(isValidSaveState(candidate),false);
  assert.equal(isValidSaveState(state),true);
});

test('identical initial JSON and identical validated decisions yield identical four-shift outcomes',()=>{
  const original=createWorld(34791);
  original.mode='manual';
  const savedStart=JSON.stringify(original);
  const a=JSON.parse(savedStart);
  const b=JSON.parse(savedStart);
  for(let shift=0;shift<4;shift++){
    const decisions={
      openai:decision('water','Reservar agua para el próximo turno.'),
      gemini:decision('farmer','Conservar la producción agrícola.')
    };
    advanceShift(a,decisions,'manual');
    advanceShift(b,JSON.parse(JSON.stringify(decisions)),'manual');
    assert.equal(JSON.stringify(a),JSON.stringify(b));
    assert.equal(a.hour,(shift+1)%4*6);
  }
  assert.equal(a.day,1);
  assert.equal(a.hour,0);
  assert.ok(a.events.every(event=>event.hour>=0&&event.hour<24),'All emitted events must use valid 00–23 hours.');
  assert.equal(isValidSaveState(a),true);
});
