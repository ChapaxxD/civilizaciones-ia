import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift} from '../public/engine.js';
import {buildManualPrompt} from '../public/manual.js';
import {isValidSaveState} from '../public/save-validation.js';
import {governorName,renameGovernors,normalizeGovernorName,modelChatUrl} from '../public/governor-names.js';

test('new experiments use neutral names, without changing stable faction IDs',()=>{
 const s=createWorld();
 assert.deepEqual(s.civilizations.map(c=>c.id),['openai','gemini']);
 assert.deepEqual(s.civilizations.map(c=>c.name),['Civilización A','Civilización B']);
 assert.ok(isValidSaveState(s));
});

test('custom names remain in JSON saves and appear in prompts, without changing mechanics',()=>{
 const s=createWorld(34791);s.mode='manual';
 renameGovernors(s,{openai:'  Claude   Sonnet  ',gemini:'DeepSeek R1'});
 assert.deepEqual(s.civilizations.map(c=>c.name),['Claude Sonnet','DeepSeek R1']);
 assert.deepEqual(s.civilizations.map(c=>c.id),['openai','gemini']);
 assert.match(buildManualPrompt(s,'openai'),/GOBERNÁS LA CIVILIZACIÓN CLAUDE SONNET/);
 assert.match(buildManualPrompt(s,'gemini'),/GOBERNÁS LA CIVILIZACIÓN DEEPSEEK R1/);
 const saved=JSON.parse(JSON.stringify(s));
 assert.ok(isValidSaveState(saved));
 assert.deepEqual(saved.civilizations.map(c=>c.name),['Claude Sonnet','DeepSeek R1']);
 advanceShift(saved,{openai:{priority:'farmer',build:'farm',stance:'isolation',reason:'Cultivar'},gemini:{priority:'water',build:'well',stance:'isolation',reason:'Agua'}},'manual');
 assert.ok(isValidSaveState(saved));
 assert.equal(governorName(saved,'openai'),'Claude Sonnet');
});

test('renaming a game never erases decisions, resources or existing events',()=>{
 const s=createWorld(),snapshot=JSON.parse(JSON.stringify(s));
 s.manual={day:1,hour:0,decisions:{openai:{priority:'farmer',build:'farm',stance:'isolation',reason:'Mantener'}}};
 renameGovernors(s,{openai:'Grok',gemini:'Qwen'});
 assert.deepEqual(s.civilizations[0].resources,snapshot.civilizations[0].resources);
 assert.deepEqual(s.events,snapshot.events);
 assert.deepEqual(s.manual.decisions.openai,{priority:'farmer',build:'farm',stance:'isolation',reason:'Mantener'});
 assert.ok(isValidSaveState(s));
});

test('name validation rejects identical, empty, long or unsafe labels without partial changes',()=>{
 const s=createWorld(),initial=s.civilizations.map(c=>c.name);
 for(const names of [
  {openai:'Claude',gemini:' claude '},
  {openai:'',gemini:'Gemini'},
  {openai:'x'.repeat(41),gemini:'Gemini'},
  {openai:'<img src=x>',gemini:'Gemini'},
  {openai:'Claude\nSonnet',gemini:'Gemini'},
  {openai:'Claude',gemini:1}
 ]){
  assert.throws(()=>renameGovernors(s,names));
  assert.deepEqual(s.civilizations.map(c=>c.name),initial);
 }
 assert.equal(normalizeGovernorName('  Claude   4  '),'Claude 4');
});

test('known model shortcuts are fixed URLs, unknown models never become links',()=>{
 assert.equal(modelChatUrl('Claude Sonnet'),'https://claude.ai/');
 assert.equal(modelChatUrl('ChatGPT'),'https://chatgpt.com/');
 assert.equal(modelChatUrl('Gemini 3'),'https://gemini.google.com/');
 assert.equal(modelChatUrl('DeepSeek R1'),'https://chat.deepseek.com/');
 assert.equal(modelChatUrl('Mi modelo local'),null);
 assert.equal(modelChatUrl('https://bad.example.com'),null);
});
