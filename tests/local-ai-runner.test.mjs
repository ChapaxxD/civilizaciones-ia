import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseOptions,runLocalExperiment,OLLAMA_URL} from '../scripts/local-ai-runner.mjs';
import {isValidSaveState} from '../public/save-validation.js';

const decision=(name)=>JSON.stringify({
 priority:name==='qwen3:4b'?'farmer':'water',
 build:name==='qwen3:4b'?'farm':'well',
 stance:'isolation',reason:'Mantener suficientes recursos para el pueblo.',actions:[],restPlan:null
});
function mockOllama({badFor=null,alwaysBad=false}={}){
 const calls=[];
 const impl=async (url,options={})=>{
  assert.ok(url.startsWith(OLLAMA_URL+'/'),'No requests to external services');
  if(url.endsWith('/api/tags')){
   return new Response(JSON.stringify({models:[{name:'qwen3:4b'},{name:'gemma3:4b'}]}),{status:200});
  }
  assert.equal(url,OLLAMA_URL+'/api/chat');
  assert.equal(options.method,'POST');
  const body=JSON.parse(options.body);
  assert.equal(body.stream,false);
  assert.equal(body.format,'json');
  assert.equal(body.think,false);
  assert.equal(body.messages.length,2);
  assert.match(body.messages[1].content,/CIVITAS LAB/);
  calls.push(body);
  const firstBad=badFor===body.model&&calls.filter(x=>x.model===badFor).length===1;
  const output=alwaysBad||firstBad?JSON.stringify({priority:'fake'}):decision(body.model);
  return new Response(JSON.stringify({model:body.model,message:{content:output},eval_count:50}),{status:200});
 };
 return {impl,calls};
}
function config(out){return {out,turns:2,seed:34791,modelA:'qwen3:4b',modelB:'gemma3:4b',resume:null}}
async function read(out,name){return JSON.parse(await readFile(join(out,name),'utf8'))}
test('parseOptions keeps local model names and rejects unsafe input',()=>{
 assert.equal(parseOptions(['--turns','4']).turns,4);
 assert.equal(parseOptions(['--model-a','qwen3:4b','--model-b','gemma3:4b']).modelA,'qwen3:4b');
 assert.equal(parseOptions(['--help']).help,true);
 assert.throws(()=>parseOptions(['--turns','1000']),/turns/);
 assert.throws(()=>parseOptions(['--model-a','https://evil.invalid']),/modelo/);
 assert.throws(()=>parseOptions(['--model-a','gemma3:4b','--model-b','gemma3:4b']),/distintos/);
 assert.throws(()=>parseOptions(['--resume','foo','--seed','123']),/reanud/);
});
test('local agent applies both decisions using exact manual engine, with isolated prompts and resumable snapshots',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'civitas-local-'));
 try{
  const out=join(folder,'run');
  const mock=mockOllama();
  const logs=[];
  const result=await runLocalExperiment(config(out),{fetchImpl:mock.impl,onProgress:e=>logs.push(e)});
  assert.equal(result.completed,2);
  assert.equal(result.state.day,0);
  assert.equal(result.state.hour,12);
  assert.ok(isValidSaveState(result.state));
  assert.equal(result.state.mode,'manual');
  assert.deepEqual(result.state.civilizations.map(c=>c.name),['qwen3:4b','gemma3:4b']);
  assert.equal(mock.calls.length,4);
  assert.deepEqual(mock.calls.map(c=>c.model),['qwen3:4b','gemma3:4b','qwen3:4b','gemma3:4b']);
  assert.ok(mock.calls.every(x=>!x.messages[1].content.includes('DECISIÓN PRIVADA DEL OTRO')));
  const first=await read(out,'turn-00001.json');
  assert.equal(first.status,'completed');
  assert.ok(first.governments.openai.prompt.includes('QWEN3:4B'));
  assert.ok(first.governments.gemini.prompt.includes('GEMMA3:4B'));
  assert.match(first.governments.openai.prompt,/"other": null/);
  assert.match(first.governments.gemini.prompt,/"other": null/);
  assert.ok(first.governments.openai.attempts[0].valid);
  assert.equal(first.after.hour,6);
  const saved=await read(out,'state.json');
  assert.equal(saved.hour,12);
  assert.ok(isValidSaveState(saved));
  assert.equal(logs.filter(x=>x.status==='completed').length,2);
  const extra=await runLocalExperiment({out,turns:1,resume:out},{fetchImpl:mock.impl});
  assert.equal(extra.state.hour,18);
  assert.equal(mock.calls.length,6);
  assert.deepEqual((await read(out,'summary.json')).final.hour,18);
 }finally{await rm(folder,{recursive:true,force:true})}
});
test('invalid output is never applied; partial accepted A is preserved and B retries when resuming',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'civitas-local-'));
 try{
  const out=join(folder,'run');
  const mock=mockOllama({badFor:'gemma3:4b',alwaysBad:true});
  // Force A to be valid and B to be bad on all attempts.
  let counter=0;
  const fetchImpl=async(url,opts)=>{
   const r=await mock.impl(url,opts);
   if(url.endsWith('/api/chat')){
    const model=JSON.parse(opts.body).model;
    if(model==='qwen3:4b')return new Response(JSON.stringify({message:{content:decision(model)}}),{status:200});
    counter++;
   }
   return r;
  };
  await assert.rejects(runLocalExperiment({...config(out),turns:1},{fetchImpl}),/no entregó un JSON válido/);
  assert.equal(counter,3);
  const partial=await read(out,'state.json');
  assert.equal(partial.day,0);
  assert.equal(partial.hour,0);
  assert.ok(partial.manual.decisions.openai);
  assert.equal(partial.manual.decisions.gemini,undefined);
  const log=await read(out,'turn-00001.json');
  assert.equal(log.status,'blocked');
  assert.equal(log.governments.gemini.attempts.length,3);
  const clean=mockOllama();
  const result=await runLocalExperiment({out,turns:1,resume:out},{fetchImpl:clean.impl});
  assert.equal(clean.calls.filter(c=>c.model==='qwen3:4b').length,0);
  assert.equal(clean.calls.filter(c=>c.model==='gemma3:4b').length,1);
  assert.equal(result.state.hour,6);
  assert.ok(isValidSaveState(result.state));
  assert.equal((await read(out,'turn-00001.json')).status,'completed');
 }finally{await rm(folder,{recursive:true,force:true})}
});
