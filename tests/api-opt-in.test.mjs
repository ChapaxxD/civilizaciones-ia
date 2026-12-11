import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../netlify/functions/decide.mjs';

const envKeys=['SIM_ENABLE_API','SIM_ACCESS_PIN','OPENAI_API_KEY','GEMINI_API_KEY'];
const snapshot=Object.fromEntries(envKeys.map(key=>[key,process.env[key]]));
function restore(){
  for(const key of envKeys){
    if(snapshot[key]===undefined)delete process.env[key];
    else process.env[key]=snapshot[key];
  }
}

test('API provider endpoint denies POST by default even when provider secrets are configured',async t=>{
  t.after(restore);
  process.env.SIM_ACCESS_PIN='test-pin-local-only';
  process.env.OPENAI_API_KEY='test-placeholder-not-a-secret';
  process.env.GEMINI_API_KEY='test-placeholder-not-a-secret';
  delete process.env.SIM_ENABLE_API;
  let usedProvider=false;
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>{usedProvider=true;throw Error('Provider must not be reached');};
  t.after(()=>{globalThis.fetch=originalFetch;});
  const req=new Request('https://example.invalid/.netlify/functions/decide',{
    method:'POST',headers:{'Content-Type':'application/json','X-Sim-Pin':'test-pin-local-only'},
    body:JSON.stringify({civilization:'openai',state:{day:1,own:{people:10}}})
  });
  const response=await handler(req);
  assert.equal(response.status,503);
  assert.match((await response.json()).error,/deshabilitado/);
  assert.equal(usedProvider,false);
});

test('the opt-in requires the exact string true, and existing missing-credentials guard remains intact',async t=>{
  t.after(restore);
  delete process.env.SIM_ACCESS_PIN;
  delete process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  for(const flag of ['TRUE','1','false','yes']){
    process.env.SIM_ENABLE_API=flag;
    const response=await handler(new Request('https://example.invalid/.netlify/functions/decide',{method:'POST'}));
    assert.equal(response.status,503);
    assert.match((await response.json()).error,/deshabilitado/);
  }
  process.env.SIM_ENABLE_API='true';
  const response=await handler(new Request('https://example.invalid/.netlify/functions/decide',{method:'POST'}));
  assert.equal(response.status,503);
  assert.match((await response.json()).error,/Configurar/);
});

test('non-POST requests are rejected regardless of the API opt-in flag',async t=>{
  t.after(restore);
  delete process.env.SIM_ENABLE_API;
  const response=await handler(new Request('https://example.invalid/.netlify/functions/decide',{method:'GET'}));
  assert.equal(response.status,405);
});
