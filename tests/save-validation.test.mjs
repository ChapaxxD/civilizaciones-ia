import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift} from '../public/engine.js';
import {isValidSaveState,loadInitialSave} from '../public/save-validation.js';
import {pendingManual,validateManualDecision} from '../public/manual.js';

const decision=()=>validateManualDecision({
 priority:'farmer',build:'farm',stance:'isolation',reason:'Mantener el abastecimiento.',
 actions:[],requestFood:0,requestWater:0,offerFood:0,offerWood:0,donateFood:0,donateWater:0
});

test('accepts a fresh world and a serialized copy',()=>{
 const state=createWorld();
 assert.equal(isValidSaveState(state),true);
 assert.equal(isValidSaveState(JSON.parse(JSON.stringify(state))),true);
});

test('accepts manual mode with pending decisions for either or both governments',()=>{
 const state=createWorld();
 state.mode='manual';
 const pending=pendingManual(state);
 pending.decisions.openai=decision();
 assert.equal(isValidSaveState(state),true);
 pending.decisions.gemini=decision();
 assert.equal(isValidSaveState(state),true);
});

test('accepts a save after a complete simultaneous manual turn',()=>{
 const state=createWorld(123);
 state.mode='manual';
 advanceShift(state,{openai:decision(),gemini:decision()},'manual');
 state.manual={day:state.day+1,hour:Number(state.hour||0),decisions:{}};
 assert.equal(isValidSaveState(state),true);
});

test('accepts extended population roles and optional simulation data',()=>{
 const state=createWorld();
 state.civilizations[0].people[0].role='rest';
 state.civilizations[0].people[1].role='child';
 state.civilizations[0].laborHistory=[];
 state.civilizations[0].fauna=[];
 assert.equal(isValidSaveState(state),true);
});

test('rejects malformed core state and invalid pending manual JSON without mutation',()=>{
 const state=createWorld();
 const before=JSON.stringify(state);
 assert.equal(isValidSaveState(state),true);
 assert.equal(JSON.stringify(state),before);
 const badResource=structuredClone(state);badResource.civilizations[0].resources.food=Infinity;
 const badRole=structuredClone(state);badRole.civilizations[0].people[0].role='administrator';
 const badMode=structuredClone(state);badMode.mode='unknown';
 const badPending=structuredClone(state);badPending.mode='manual';badPending.manual={day:1,hour:0,decisions:{openai:{priority:'hack',build:'farm',stance:'isolation',reason:'x'}}};
 for(const candidate of [null,{},badResource,badRole,badMode,badPending])assert.equal(isValidSaveState(candidate),false);
});


test('preserves an incompatible local save as a recovery copy',()=>{
 const raw='{"version":2,"corrupt":true}';
 const loaded=loadInitialSave(raw,()=>createWorld(77));
 assert.equal(loaded.recovered,true);assert.equal(loaded.backup,raw);assert.equal(loaded.state.seed,77);
});

test('loads a valid local save without replacing it',()=>{
 const saved=createWorld(88);
 const loaded=loadInitialSave(JSON.stringify(saved),()=>{throw new Error('unexpected replacement');});
 assert.equal(loaded.recovered,false);assert.equal(loaded.state.seed,88);assert.equal(loaded.backup,null);
});
