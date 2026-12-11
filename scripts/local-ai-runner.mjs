/*
 * Local-only Civitas Lab experiment runner.
 * Sends the SAME PRIVATE GOVERNMENT PROMPTS as manual mode to Ollama on loopback.
 * Never calls a paid API, hosted chat website, or Netlify endpoint.
 */
import {readFile,writeFile,rename,mkdir,access} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createWorld,advanceShift} from '../public/engine.js';
import {buildManualPrompt,manualNeeded,pendingManual,parseManualJSON} from '../public/manual.js';
import {renameGovernors} from '../public/governor-names.js';
import {isValidSaveState} from '../public/save-validation.js';

export const OLLAMA_URL='http://127.0.0.1:11434';
export const DEFAULT_MODELS={openai:'qwen3:4b',gemini:'gemma3:4b'};
const GOVERNMENTS=['openai','gemini'];
const MAX_OUTPUT=32768;
const usage=()=>[
 'Civitas Lab — agente local de experimentos, sin API comercial',
 '',
 'Requisitos: Node.js 20+, Ollama en esta PC y ambos modelos descargados.',
 'Uso:',
 '  npm run experiment:local -- --model-a qwen3:4b --model-b gemma3:4b --turns 4 --out experiments/ensayo-001',
 '  npm run experiment:local -- --resume experiments/ensayo-001 --turns 4',
 '',
 ' --turns N       Turnos adicionales de 6 horas (1 a 100, por ejecución).',
 ' --model-a NAME  Modelo local Ollama que gobierna la Civilización A.',
 ' --model-b NAME  Modelo local Ollama que gobierna la Civilización B.',
 ' --seed N        Semilla inicial, por defecto 34791.',
 ' --out PATH      Carpeta nueva de resultados. No sobrescribe otra ejecución.',
 ' --resume PATH   Reanuda un experimento existente, conserva decisiones pendientes.',
 ' --help          Ayuda.',
 'El resultado state.json se puede importar a la interfaz web de Civitas Lab.',
 'Solo se usa http://127.0.0.1:11434; no hay conectores a cuentas personales.'
].join('\n');
const json=value=>JSON.stringify(value,null,2)+'\n';
const exists=async file=>{try{await access(file);return true}catch{return false}};
const stamp=()=>new Date().toISOString();
const modelOkay=value=>typeof value==='string'&&value.length<=96&&/^[a-z0-9][a-z0-9_.-]*(?:\/[a-z0-9][a-z0-9_.-]*)?(?::[a-z0-9][a-z0-9_.-]*)?$/i.test(value);
export function parseOptions(args){
 const options={turns:4,seed:34791,modelA:DEFAULT_MODELS.openai,modelB:DEFAULT_MODELS.gemini,out:'experiments/local-001',resume:null};
 const known=new Set(['--turns','--seed','--model-a','--model-b','--out','--resume']);
 const provided=new Set();
 for(let i=0;i<args.length;i++){
  const key=args[i];if(key==='--help'||key==='-h')return {help:true};
  if(!known.has(key))throw Error('Opción desconocida: '+key+'\n'+usage());
  if(provided.has(key))throw Error('Opción repetida: '+key);
  provided.add(key);
  const value=args[++i];if(!value||value.startsWith('--'))throw Error('Falta el valor para '+key);
  switch(key){
   case '--turns':options.turns=Number(value);break;
   case '--seed':options.seed=Number(value);break;
   case '--model-a':options.modelA=value;break;
   case '--model-b':options.modelB=value;break;
   case '--out':options.out=value;break;
   case '--resume':options.resume=value;break;
  }
 }
 if(!Number.isSafeInteger(options.turns)||options.turns<1||options.turns>100)throw Error('--turns debe ser entero entre 1 y 100.');
 if(!Number.isSafeInteger(options.seed)||options.seed<0||options.seed>0xffffffff)throw Error('--seed debe ser un entero de 0 a 4294967295.');
 if(!modelOkay(options.modelA)||!modelOkay(options.modelB))throw Error('Nombre de modelo Ollama no permitido.');
 if(options.modelA===options.modelB&&!options.resume)throw Error('Para comparar dos IA, elegí modelos distintos.');
 if(options.resume&&['--out','--seed','--model-a','--model-b'].some(x=>provided.has(x)))
  throw Error('Al reanudar se conservan los modelos y la semilla: usá solo --resume y --turns.');
 options.out=resolve(options.resume||options.out);
 return options;
}
async function atomicJson(path,object){
 const temporary=path+'.tmp-'+process.pid;
 try{await writeFile(temporary,json(object),'utf8');await rename(temporary,path)}
 catch(error){try{await import('node:fs/promises').then(m=>m.unlink(temporary))}catch{}throw error}
}
async function readJson(path){return JSON.parse(await readFile(path,'utf8'))}
function progress(state){return Math.round(state.day*4+Number(state.hour||0)/6)}
export function metrics(state){
 return {day:state.day,hour:Number(state.hour||0),contact:state.bridge?.status||null,
  governments:state.civilizations.map(c=>({id:c.id,name:c.name,population:c.people.length,
   resources:{food:c.resources.food,water:c.resources.water,wood:c.resources.wood,stone:c.resources.stone},
   avgHappiness:c.people.length?Number((c.people.reduce((n,p)=>n+p.happiness,0)/c.people.length).toFixed(2)):0}))};
}
async function checkInstalledModels(fetchImpl,models){
 let response;
 try{response=await fetchImpl(OLLAMA_URL+'/api/tags',{signal:AbortSignal.timeout(10000),redirect:'error'})}
 catch(error){throw Error('Ollama local no responde en 127.0.0.1:11434. Abrí Ollama e intentá de nuevo. '+error.message)}
 if(!response.ok)throw Error('Ollama devolvió HTTP '+response.status+' al consultar modelos.');
 const body=await response.json();
 const installed=new Set((body.models||[]).flatMap(x=>[x.name,x.model]).filter(Boolean));
 for(const name of models)if(!installed.has(name))throw Error('Modelo Ollama no instalado: '+name+'. Ejecutá: ollama pull '+name);
}
async function queryOllama(fetchImpl,model,prompt,repair=''){
 const userPrompt=repair?prompt+'\n\nCORRECCIÓN DE FORMATO: '+repair+'\nDevolvé ÚNICAMENTE JSON válido que cumpla las reglas anteriores.':prompt;
 const response=await fetchImpl(OLLAMA_URL+'/api/chat',{
  method:'POST',redirect:'error',
  headers:{'Content-Type':'application/json'},
  body:JSON.stringify({
   model,
   messages:[{role:'system',content:'Actuá únicamente como el gobernante de la civilización indicada en el mensaje. Entregá solo un objeto JSON que cumpla el esquema de Civitas Lab. No agregues Markdown ni textos externos.'},{role:'user',content:userPrompt}],
   format:'json',stream:false,think:false,keep_alive:'0',
   options:{temperature:0.7,num_ctx:16384,num_predict:1200}
  }),
  signal:AbortSignal.timeout(15*60*1000)
 });
 if(!response.ok)throw Error('Ollama '+model+' devolvió HTTP '+response.status);
 const data=await response.json();
 const raw=data.message?.content;
 if(typeof raw!=='string'||!raw.trim()||raw.length>MAX_OUTPUT)throw Error('Respuesta vacía o demasiado extensa ('+model+').');
 return {raw,stats:{model:data.model||model,promptEvalCount:data.prompt_eval_count??null,evalCount:data.eval_count??null,totalDurationNs:data.total_duration??null}};
}
async function setupRun(options){
 const statePath=join(options.out,'state.json');
 const configPath=join(options.out,'run-config.json');
 if(options.resume){
  const config=await readJson(configPath),state=await readJson(statePath);
  if(config.version!==1||config.provider!=='ollama-local')throw Error('Configuración de reanudación incompatible.');
  if(!modelOkay(config.modelA)||!modelOkay(config.modelB))throw Error('El registro contiene nombres de modelos inválidos.');
  if(!isValidSaveState(state)||state.mode!=='manual')throw Error('state.json no es una partida manual válida.');
  if(state.civilizations[0].name!==config.modelA||state.civilizations[1].name!==config.modelB)
   throw Error('Los modelos de la partida no coinciden con la configuración. No se puede reanudar de forma segura.');
  return {config,state};
 }
 if(await exists(statePath)||await exists(configPath))throw Error('La carpeta contiene una partida. Usá --resume o una carpeta --out diferente.');
 await mkdir(options.out,{recursive:true});
 const state=createWorld(options.seed);
 state.mode='manual';
 renameGovernors(state,{openai:options.modelA,gemini:options.modelB});
 if(!isValidSaveState(state))throw Error('La partida inicial no pasó validación.');
 const config={version:1,provider:'ollama-local',endpoint:OLLAMA_URL,seed:options.seed,
  modelA:options.modelA,modelB:options.modelB,createdAt:stamp(),source:'Civitas Lab engine, manual rules, 6-hour turns'};
 await atomicJson(configPath,config);
 await atomicJson(statePath,state);
 return {config,state};
}
export async function runLocalExperiment(options,{fetchImpl=fetch,onProgress=()=>{}}={}){
 if(!options||!options.out||!Number.isSafeInteger(options.turns)||options.turns<1||options.turns>100)
  throw Error('Configuración del experimento inválida.');
 const {config,state:initialState}=await setupRun(options);
 let state=initialState;
 await checkInstalledModels(fetchImpl,[config.modelA,config.modelB]);
 for(let n=0;n<options.turns;n++){
  const turn=progress(state)+1;
  const file=join(options.out,'turn-'+String(turn).padStart(5,'0')+'.json');
  const started=await exists(file)?await readJson(file):null;
  if(started?.status==='completed')throw Error('Ya existe un resultado completo para este turno. Revisá la partida.');
  const record=started||{turn,startedAt:stamp(),status:'pending',before:metrics(state),governments:{}};
  const snapshot=structuredClone(state);
  const needed=manualNeeded(snapshot);
  const pending=pendingManual(state);
  for(const id of GOVERNMENTS){
   if(!needed.includes(id))continue;
   const model=id==='openai'?config.modelA:config.modelB;
   const prompt=buildManualPrompt(snapshot,id);
   const item=record.governments[id]||{model,prompt,attempts:[],status:'pending'};
   if(item.model!==model||item.prompt!==prompt)throw Error('La partida no coincide con el prompt previo en '+file);
   record.governments[id]=item;
   if(pending.decisions[id]){
    item.status='accepted';item.decision=pending.decisions[id];
    continue;
   }
   let problem='',accepted=null;
   for(let attempt=0;attempt<3;attempt++){
    let result;
    try{result=await queryOllama(fetchImpl,model,prompt,problem)}
    catch(error){
     item.attempts.push({at:stamp(),error:'transport: '+error.message});
     await atomicJson(file,record);
     throw Error('Error consultando modelo '+model+'. Partida guardada para reanudar: '+error.message);
    }
    try{
     const decision=parseManualJSON(result.raw);
     item.attempts.push({at:stamp(),raw:result.raw,stats:result.stats,valid:true});
     accepted=decision;break;
    }catch(error){
     problem=error.message;
     item.attempts.push({at:stamp(),raw:result.raw,stats:result.stats,valid:false,error:problem});
    }
    await atomicJson(file,record);
   }
   if(!accepted){
    item.status='invalid';record.status='blocked';
    await atomicJson(file,record);
    throw Error('El modelo '+model+' no entregó un JSON válido tras 3 intentos. El simulador NO avanzó.');
   }
   item.status='accepted';item.decision=accepted;
   pending.decisions[id]=accepted;
   if(!isValidSaveState(state))throw Error('Estado intermedio incompatible; se detuvo el experimento.');
   await atomicJson(file,record);
   await atomicJson(join(options.out,'state.json'),state);
   onProgress({turn,model,id,status:'accepted'});
  }
  if(!needed.every(id=>pending.decisions[id]))throw Error('Faltan decisiones, no se avanzó el reloj.');
  const next=structuredClone(state);
  advanceShift(next,{...pending.decisions},'manual');
  next.manual={day:next.day+1,hour:Number(next.hour||0),decisions:{}};
  if(!isValidSaveState(next))throw Error('Resultado inválido; se conserva el estado previo.');
  record.after=metrics(next);record.status='completed';record.completedAt=stamp();
  // A complete record is written before the new state. Resume logic reconciles a
  // post-crash completed record if the state still points at the previous turn.
  await atomicJson(join(options.out,'state.json'),next);
  await atomicJson(file,record);
  state=next;
  onProgress({turn,status:'completed',day:state.day,hour:state.hour});
 }
 await atomicJson(join(options.out,'summary.json'),{...config,completedShifts:progress(state),lastRunAt:stamp(),final:metrics(state)});
 return {state,completed:options.turns,out:options.out,config};
}
async function main(){
 const options=parseOptions(process.argv.slice(2));
 if(options.help){console.log(usage());return}
 console.log('Civitas Lab | Ollama local | '+options.turns+' turno(s) | '+options.out);
 console.log('Sin API comercial. Las respuestas se solicitan solo en 127.0.0.1:11434.');
 const result=await runLocalExperiment(options,{onProgress:event=>{
  if(event.status==='accepted')console.log('Turno '+event.turn+' | '+event.model+' | decisión validada');
  else console.log('Turno '+event.turn+' completado | Día '+event.day+' · '+event.hour+':00');
 }});
 console.log('Partida lista: '+join(result.out,'state.json'));
 console.log('Importala en Civitas Lab para ver el mapa y los resultados.');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 main().catch(error=>{console.error('Experimento detenido: '+error.message);process.exitCode=1});
}
