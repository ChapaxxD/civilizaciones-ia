import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld} from '../public/engine.js';
import {isValidSaveState} from '../public/save-validation.js';

test('accepts a fresh Civitas Lab save',()=>{
  assert.equal(isValidSaveState(createWorld()),true);
});

test('accepts a save after simulation advances',async()=>{
  const state=createWorld(123);
  for(let i=0;i<25;i++) {
    // Simulate ordinary daily decisions and generated history.
    const decisions={openai:{priority:'farmer',build:'farm',stance:'cooperate'},gemini:{priority:'water',build:'well',stance:'trade'}};
    const {advanceDay}=await import('../public/engine.js');
    advanceDay(state,decisions);
  }
  assert.equal(isValidSaveState(state),true);
});

test('rejects malformed, oversized, or inconsistent save structures',()=>{
  const base=createWorld();
  const badDay=structuredClone(base);badDay.day=-1;
  const badPeople=structuredClone(base);badPeople.civilizations[0].people[0].health=999;
  const badResources=structuredClone(base);badResources.civilizations[0].resources.food=Infinity;
  const badBuildings=structuredClone(base);badBuildings.civilizations[0].buildings[0].kind='script';
  const tooManyPeople=structuredClone(base);tooManyPeople.civilizations[0].people=Array(1501).fill(base.civilizations[0].people[0]);
  for(const candidate of [null,{},badDay,badPeople,badResources,badBuildings,tooManyPeople]) {
    assert.equal(isValidSaveState(candidate),false);
  }
});

test('does not mutate the supplied save while validating',()=>{
  const state=createWorld();
  const before=JSON.stringify(state);
  assert.equal(isValidSaveState(state),true);
  assert.equal(JSON.stringify(state),before);
});
