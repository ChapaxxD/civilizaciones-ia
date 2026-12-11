/*
 * Civitas Lab multi-provider coordinator CLI.
 * Official Gemini Developer API (opt-in) + local Ollama, in any combination.
 * This does NOT access personal ChatGPT or Gemini browser sessions.
 */
import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
import {runLocalExperiment} from './local-ai-runner.mjs';
import {DEFAULT_GEMINI_MODEL,isProvider,isSafeModelId} from './model-providers.mjs';

const help=()=>[
 'Civitas Lab — coordinador de modelos: Ollama local + Gemini oficial',
 'Ejemplo: modelo A local contra Gemini (requiere clave Free Tier configurada):',
 '  npm run experiment:coordinate -- --provider-a ollama --model-a qwen3:4b \\',
 '    --provider-b gemini --model-b gemini-3.5-flash-lite --turns 4 \\',
 '    --max-gemini-calls 8 --allow-gemini --out experiments/mi-comparacion',
 'Reanudar:',
 '  npm run experiment:coordinate -- --resume experiments/mi-comparacion --turns 4 --allow-gemini',
 '',
 ' --provider-a / --provider-b ollama|gemini',
 ' --model-a / --model-b    Identificadores oficiales de modelos',
 ' --turns N                Turnos de 6 horas (1 a 100 por comando)',
 ' --seed N                 Semilla (0 a 4294967295)',
 ' --max-gemini-calls N     Tope TOTAL por experimento, incluidos reintentos (1 a 200)',
 ' --allow-gemini           Consentimiento explícito para consultar la API de Google',
 ' --out PATH               Carpeta de resultados nueva',
 ' --resume PATH            Reanudar experimento y su presupuesto anterior',
 '',
 'IMPORTANTE: Google puede cobrar si tu proyecto/API key tiene facturación activa.',
 'Este contador limita llamadas, NO garantiza cero cargos. Verificá Free Tier en AI Studio.',
 'La clave se lee solo de GEMINI_API_KEY (variable de entorno), nunca de argumentos.',
 'Sin --allow-gemini no se hacen llamadas a Google.'
].join('\n');

export function parseCoordinatorOptions(args){
 const opts={
  turns:4,seed:34791,providerA:'ollama',providerB:'gemini',
  modelA:'qwen3:4b',modelB:DEFAULT_GEMINI_MODEL,maxGeminiCalls:8,
  allowGemini:false,out:'experiments/coordinator-001',resume:null
 };
 const permitted=new Map([
  ['--provider-a','providerA'],['--provider-b','providerB'],
  ['--model-a','modelA'],['--model-b','modelB'],
  ['--turns','turns'],['--seed','seed'],
  ['--max-gemini-calls','maxGeminiCalls'],['--out','out'],['--resume','resume']
 ]);
 const provided=new Set();
 for(let i=0;i<args.length;i++){
  const key=args[i];
  if(key==='--help'||key==='-h')return {help:true};
  if(key==='--allow-gemini'){
   if(provided.has(key))throw Error('Opción repetida '+key);
   provided.add(key);opts.allowGemini=true;continue;
  }
  if(!permitted.has(key))throw Error('Opción desconocida '+key+'\n'+help());
  if(provided.has(key))throw Error('Opción repetida '+key);
  provided.add(key);
  const value=args[++i];
  if(value===undefined||value.startsWith('--'))throw Error('Falta el valor de '+key);
  const field=permitted.get(key);
  opts[field]=['turns','seed','maxGeminiCalls'].includes(field)?Number(value):value;
 }
 if(!Number.isSafeInteger(opts.turns)||opts.turns<1||opts.turns>100)
  throw Error('--turns debe ser entero 1..100.');
 if(!Number.isSafeInteger(opts.seed)||opts.seed<0||opts.seed>0xffffffff)
  throw Error('--seed debe ser entero 0..4294967295.');
 if(!Number.isSafeInteger(opts.maxGeminiCalls)||opts.maxGeminiCalls<1||opts.maxGeminiCalls>200)
  throw Error('--max-gemini-calls debe ser entero 1..200.');
 if(opts.resume){
  for(const key of ['--provider-a','--provider-b','--model-a','--model-b','--out','--seed','--max-gemini-calls']){
   if(provided.has(key))throw Error('Al reanudar conservamos los modelos, la semilla y el límite de llamadas: no uses '+key);
  }
  opts.out=resolve(opts.resume);
  opts.resume=opts.out;
  return opts;
 }
 if(!isProvider(opts.providerA)||!isProvider(opts.providerB))
  throw Error('Los proveedores disponibles son ollama y gemini.');
 if(provided.has('--provider-a')&&!provided.has('--model-a'))
  opts.modelA=opts.providerA==='ollama'?'qwen3:4b':DEFAULT_GEMINI_MODEL;
 if(provided.has('--provider-b')&&!provided.has('--model-b'))
  opts.modelB=opts.providerB==='ollama'?'gemma3:4b':DEFAULT_GEMINI_MODEL;
 if(!isSafeModelId(opts.modelA)||!isSafeModelId(opts.modelB))
  throw Error('Identificador de modelo inválido.');
 if(opts.providerA==='gemini'&&!opts.modelA.startsWith('gemini-')||
    opts.providerB==='gemini'&&!opts.modelB.startsWith('gemini-'))
  throw Error('Para Gemini usá un modelo que comience por gemini-.');
 if(opts.providerA===opts.providerB&&opts.modelA===opts.modelB)
  throw Error('Elegí dos modelos diferentes si querés comparar gobiernos.');
 if((opts.providerA==='gemini'||opts.providerB==='gemini')&&!opts.allowGemini)
  throw Error('Gemini requiere --allow-gemini y revisión previa de Free Tier/facturación.');
 opts.out=resolve(opts.out);
 return opts;
}

export async function runCoordinator(options,deps={}){
 return runLocalExperiment(options,deps);
}
async function main(){
 const options=parseCoordinatorOptions(process.argv.slice(2));
 if(options.help){console.log(help());return}
 console.log('Civitas Lab — coordinador de gobiernos IA');
 if(options.allowGemini)console.log('AVISO: el límite de solicitudes NO garantiza ausencia de cargos. Verificá Free Tier y facturación en AI Studio.');
 const result=await runCoordinator(options,{onProgress:e=>{
  if(e.status==='accepted')console.log('Turno '+e.turn+' | '+e.id+' | '+e.model+' validado.');
  if(e.status==='completed')console.log('Turno '+e.turn+' terminado. Día '+e.day+', '+e.hour+':00.');
 }});
 console.log('Listo. Partida importable: '+join(result.out,'state.json'));
 console.log('Para visualizarla, usá Importar partida en Civitas Lab.');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 main().catch(error=>{console.error('Coordinador detenido: '+error.message);process.exitCode=1});
}
