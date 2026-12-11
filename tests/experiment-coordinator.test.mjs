import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {parseCoordinatorOptions,runCoordinator} from '../scripts/experiment-coordinator.mjs';
import {GEMINI_ENDPOINT,OLLAMA_ENDPOINT,requestGemini} from '../scripts/model-providers.mjs';
import {isValidSaveState} from '../public/save-validation.js';

const localDecision=JSON.stringify({priority:'farmer',build:'farm',stance:'isolation',reason:'Conservar alimentos'});
const geminiDecision=JSON.stringify({priority:'water',build:'well',stance:'isolation',reason:'Preservar el agua'});
const output=(text,model)=>new Response(JSON.stringify({
 candidates:[{content:{parts:[{text}]},finishReason:'STOP'}],
 usageMetadata:{promptTokenCount:900, candidatesTokenCount:100,totalTokenCount:1000}
}),{status:200});
function mockProviders({geminiStatus=200,alwaysInvalid=false}={}){
 const calls=[];
 const fetchImpl=async (url,opts={})=>{
  const urlString=String(url);
  assert.ok(urlString.startsWith(GEMINI_ENDPOINT)||urlString.startsWith(OLLAMA_ENDPOINT));
  if(urlString===OLLAMA_ENDPOINT+'/api/tags')
   return new Response(JSON.stringify({models:[{name:'qwen3:4b'},{name:'gemma3:4b'}]}),{status:200});
  const body=JSON.parse(opts.body);
  calls.push({url:urlString,opts,body});
  if(urlString===OLLAMA_ENDPOINT+'/api/chat'){
   assert.equal(body.model,'qwen3:4b');
   return new Response(JSON.stringify({model:body.model,message:{content:localDecision}}),{status:200});
  }
  assert.ok(urlString.includes(':generateContent'));
  assert.equal(opts.headers['x-goog-api-key'],'mock-secret-GEMINI');
  assert.equal(body.generationConfig.responseMimeType,'application/json');
  assert.ok(!urlString.includes('mock-secret-GEMINI'));
  if(geminiStatus!==200)return new Response('{}',{status:geminiStatus});
  return output(alwaysInvalid?'{"priority":"fake"}':geminiDecision);
 };
 return {fetchImpl,calls};
}
const config=out=>parseCoordinatorOptions([
 '--provider-a','ollama','--model-a','qwen3:4b',
 '--provider-b','gemini','--model-b','gemini-3.5-flash-lite',
 '--turns','2','--max-gemini-calls','2','--allow-gemini','--out',out
]);
const deps=mock=>({fetchImpl:mock.fetchImpl,geminiApiKey:'mock-secret-GEMINI',geminiPause:async()=>{}});
async function read(out,name){return JSON.parse(await readFile(join(out,name),'utf8'));}

test('coordinator explicitly opts in to remote Gemini and enforces strict options',()=>{
 assert.throws(()=>parseCoordinatorOptions(['--provider-b','gemini']),/allow-gemini/);
 assert.throws(()=>parseCoordinatorOptions(['--allow-gemini','--turns','0']),/turns/);
 assert.throws(()=>parseCoordinatorOptions(['--allow-gemini','--max-gemini-calls','0']),/max-gemini-calls/);
 assert.throws(()=>parseCoordinatorOptions(['--allow-gemini','--model-b','https://evil.invalid']),/modelo/);
 assert.throws(()=>parseCoordinatorOptions(['--allow-gemini','--model-b','unrecognized']),/gemini-/);
 assert.throws(()=>parseCoordinatorOptions(['--resume','x','--max-gemini-calls','200','--allow-gemini']),/reanudar/);
 assert.equal(parseCoordinatorOptions(['--provider-b','ollama']).modelB,'gemma3:4b');
 assert.equal(parseCoordinatorOptions(['--provider-a','gemini','--provider-b','ollama','--allow-gemini']).modelA,'gemini-3.5-flash-lite');
 const mixed=config('experiments/example');
 assert.equal(mixed.providerB,'gemini');
 assert.equal(mixed.maxGeminiCalls,2);
 assert.equal(parseCoordinatorOptions(['--help']).help,true);
});

test('mixed Ollama+Gemini run preserves both private contexts, checkpoints and per-run Gemini request cap',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'civitas-mixed-'));
 try{
  const out=join(folder,'testcase'),mock=mockProviders();
  const result=await runCoordinator(config(out),deps(mock));
  assert.ok(isValidSaveState(result.state));
  assert.equal(result.state.day,0);
  assert.equal(result.state.hour,12);
  assert.equal(result.state.mode,'manual');
  assert.deepEqual(result.state.civilizations.map(c=>c.name),['qwen3:4b','gemini-3.5-flash-lite']);
  assert.equal(mock.calls.filter(x=>x.url.startsWith(GEMINI_ENDPOINT)).length,2);
  assert.equal(mock.calls.filter(x=>x.url===OLLAMA_ENDPOINT+'/api/chat').length,2);
  assert.equal((await read(out,'gemini-usage.json')).requestsReserved,2);
  assert.equal((await read(out,'run-config.json')).maxGeminiCalls,2);
  assert.equal((await read(out,'summary.json')).geminiRequestsReserved,2);
  const record=await read(out,'turn-00001.json');
  assert.equal(record.status,'completed');
  assert.equal(record.governments.openai.provider,'ollama');
  assert.equal(record.governments.gemini.provider,'gemini');
  assert.match(record.governments.openai.prompt,/"other": null/);
  assert.match(record.governments.gemini.prompt,/"other": null/);
  assert.equal(record.governments.gemini.attempts[0].valid,true);
  const str=JSON.stringify(record)+JSON.stringify(await read(out,'run-config.json'))+
    JSON.stringify(await read(out,'summary.json'));
  assert.ok(!str.includes('mock-secret-GEMINI'),'No credential leaks in stored records');
  await assert.rejects(runCoordinator(parseCoordinatorOptions(['--resume',out,'--turns','1','--allow-gemini']),deps(mock)),/Límite de Gemini/);
  assert.equal((await read(out,'state.json')).hour,12,'No advance on quota exhaustion');
  assert.equal((await read(out,'gemini-usage.json')).requestsReserved,2);
  assert.equal(mock.calls.filter(x=>x.url.startsWith(GEMINI_ENDPOINT)).length,2);
 }finally{await rm(folder,{recursive:true,force:true})}
});

test('remote quota 429 stops and retains accepted local decision without retries; resuming requires explicit authorization',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'civitas-429-'));
 try{
  const out=join(folder,'testcase');
  const options=parseCoordinatorOptions(['--allow-gemini','--out',out,'--turns','1','--max-gemini-calls','2']);
  const failed=mockProviders({geminiStatus:429});
  await assert.rejects(runCoordinator(options,deps(failed)),/429/);
  assert.equal(failed.calls.filter(x=>x.url.startsWith(GEMINI_ENDPOINT)).length,1);
  assert.equal((await read(out,'gemini-usage.json')).requestsReserved,1);
  const partial=await read(out,'state.json');
  assert.equal(partial.hour,0);
  assert.ok(partial.manual.decisions.openai);
  assert.equal(partial.manual.decisions.gemini,undefined);
  await assert.rejects(runCoordinator(parseCoordinatorOptions(['--resume',out,'--turns','1'])),/allow-gemini/);
  const good=mockProviders();
  const recovered=await runCoordinator(parseCoordinatorOptions(['--resume',out,'--turns','1','--allow-gemini']),deps(good));
  assert.equal(recovered.state.hour,6);
  assert.equal(good.calls.some(x=>x.url===OLLAMA_ENDPOINT+'/api/chat'),false);
  assert.equal((await read(out,'gemini-usage.json')).requestsReserved,2);
 }finally{await rm(folder,{recursive:true,force:true})}
});

test('invalid Gemini outputs reserve retries and stop once hard request budget is exhausted',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'civitas-budget-'));
 try{
  const out=join(folder,'testcase');
  const mock=mockProviders({alwaysInvalid:true});
  const options=parseCoordinatorOptions(['--allow-gemini','--out',out,'--turns','1','--max-gemini-calls','2']);
  await assert.rejects(runCoordinator(options,deps(mock)),/Límite de Gemini/);
  assert.equal((await read(out,'gemini-usage.json')).requestsReserved,2);
  assert.equal((await read(out,'state.json')).hour,0);
  assert.equal(mock.calls.filter(x=>x.url.startsWith(GEMINI_ENDPOINT)).length,2);
 }finally{await rm(folder,{recursive:true,force:true})}
});

test('Gemini adapter does not pass key through URLs and handles unavailable response safely',async()=>{
 const model='gemini-3.5-flash-lite';
 await assert.rejects(requestGemini({model,prompt:'x',apiKey:''}),/GEMINI_API_KEY/);
 await assert.rejects(requestGemini({model:'../model',prompt:'x',apiKey:'test'}),/gemini-/);
 const result=await requestGemini({model,prompt:'x',apiKey:'test',fetchImpl:async (url,opts)=>{
  assert.ok(!url.includes('test'));
  assert.equal(opts.headers['x-goog-api-key'],'test');
  return output(geminiDecision);
 }});
 assert.equal(JSON.parse(result.raw).priority,'water');
 assert.equal(result.stats.totalTokens,1000);
});

test('same experiment output folder cannot run in parallel or bypass quotas with multiple processes',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'civitas-lock-'));
 try{
  const out=join(folder,'case');
  await mkdir(out);
  await writeFile(join(out,'.civitas-run.lock'),'{"pid":9999}');
  const mock=mockProviders();
  await assert.rejects(runCoordinator(config(out),deps(mock)),/bloqueada/);
  assert.equal(mock.calls.length,0,'Blocked before any remote request');
 }finally{await rm(folder,{recursive:true,force:true})}
});
