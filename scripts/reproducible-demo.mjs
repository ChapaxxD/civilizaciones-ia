/*
 * Civitas Lab — deterministic manual demonstration, without external APIs.
 * The bundled decisions are AUTHOR-WRITTEN examples, not responses from AI models.
 * Usage: npm run demo:generate
 */
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {dirname,join,resolve} from 'node:path';
import {createWorld,advanceShift} from '../public/engine.js';
import {buildManualPrompt,manualNeeded,pendingManual,validateManualDecision} from '../public/manual.js';
import {renameGovernors} from '../public/governor-names.js';
import {isValidSaveState} from '../public/save-validation.js';

const here=dirname(fileURLToPath(import.meta.url));
const exampleDir=resolve(here,'../examples/reproducible-first-shift');
export const DEMO_SEED=34791;
const json=value=>JSON.stringify(value,null,2)+'\n';
const sha256=value=>createHash('sha256').update(value).digest('hex');

function metrics(s){
 return s.civilizations.map(c=>({
  id:c.id,name:c.name,population:c.people.length,
  resources:{...c.resources},lastDecisionSource:c.lastDecision?.source??null
 }));
}

export async function makeDemo(){
 const [decisionA,decisionB]=await Promise.all([
  readFile(join(exampleDir,'decision-a.json'),'utf8').then(JSON.parse),
  readFile(join(exampleDir,'decision-b.json'),'utf8').then(JSON.parse)
 ]);
 // No provider identification is implied. Internal IDs are stable for saves.
 const state=createWorld(DEMO_SEED);
 state.mode='manual';
 renameGovernors(state,{openai:'Modelo A (ejemplo)',gemini:'Modelo B (ejemplo)'});
 assert.ok(isValidSaveState(state));
 assert.deepEqual(manualNeeded(state),['openai','gemini']);
 const initial=json(state);
 const promptA=buildManualPrompt(state,'openai');
 const promptB=buildManualPrompt(state,'gemini');
 assert.match(promptA,/MODELO A \(EJEMPLO\)/);
 assert.match(promptB,/MODELO B \(EJEMPLO\)/);
 const choices={openai:validateManualDecision(decisionA),gemini:validateManualDecision(decisionB)};
 // Exact same validation and pending-decision structure as the manual interface.
 const pending=pendingManual(state);
 pending.decisions.openai=choices.openai;
 assert.equal(state.day,0);
 assert.equal(state.hour,0);
 assert.ok(isValidSaveState(state));
 const afterFirstDecision=json(state);
 pending.decisions.gemini=choices.gemini;
 assert.ok(isValidSaveState(state));
 const beforeMetrics=metrics(state);
 advanceShift(state,{...pending.decisions},'manual');
 state.manual={day:state.day+1,hour:Number(state.hour||0),decisions:{}};
 assert.equal(state.day,0);
 assert.equal(state.hour,6);
 assert.ok(isValidSaveState(state));
 assert.deepEqual(state.civilizations.map(c=>c.lastDecision?.source),['manual','manual']);
 const afterFirstShift=json(state);
 const manifest={
  id:'civitas-first-shift-v1',seed:DEMO_SEED,mode:'manual',hoursSimulated:6,
  exampleAuthorship:'Human-authored decisions; NOT real Claude, ChatGPT or other LLM responses.',
  saveVersion:state.version,
  governments:[{id:'openai',name:'Modelo A (ejemplo)'},{id:'gemini',name:'Modelo B (ejemplo)'}],
  expected:{day:0,hour:6,population:metrics(state).map(c=>c.population)},
  sha256:{initialState:sha256(initial),pendingFirstDecision:sha256(afterFirstDecision),afterFirstShift:sha256(afterFirstShift)},
  before:beforeMetrics,after:metrics(state),
  limitation:'Replaying the same saved state and decisions tests engine determinism, not LLM quality.'
 };
 return {initial,promptA,promptB,afterFirstDecision,afterFirstShift,manifest};
}

export async function writeDemo(outDir=join(exampleDir,'generated')){
 const files=await makeDemo();
 await mkdir(outDir,{recursive:true});
 const outputs={
  'initial-state.json':files.initial,
  'prompt-a.txt':files.promptA+'\n',
  'prompt-b.txt':files.promptB+'\n',
  'after-first-decision.json':files.afterFirstDecision,
  'after-first-shift.json':files.afterFirstShift,
  'manifest.json':json(files.manifest)
 };
 for(const [name,contents] of Object.entries(outputs)){
  await writeFile(join(outDir,name),contents,'utf8');
 }
 return {outDir,files:outputs,manifest:files.manifest};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const outDir=process.argv[2]?resolve(process.argv[2]):join(exampleDir,'generated');
  const result=await writeDemo(outDir);
  console.log('Civitas demo files created in '+outDir);
  console.log('Reproducible 6-hour result: day '+result.manifest.expected.day+', hour '+result.manifest.expected.hour);
  console.log('Decision origin: human-authored examples, NOT AI output.');
 }catch(error){console.error(error);process.exitCode=1;}
}
