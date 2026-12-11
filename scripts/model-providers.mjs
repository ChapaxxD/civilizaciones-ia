/*
 * Civitas Lab model adapters. Network endpoints are FIXED:
 * Ollama -> local loopback only, Gemini -> official Developer API.
 * No credentials are persisted or placed in URL query parameters.
 */
export const OLLAMA_ENDPOINT='http://127.0.0.1:11434';
export const GEMINI_ENDPOINT='https://generativelanguage.googleapis.com/v1beta/models/';
export const DEFAULT_GEMINI_MODEL='gemini-3.5-flash-lite';
export const MAX_MODEL_TEXT=32768;
export const MODEL_SYSTEM_PROMPT='Gobernás únicamente la civilización identificada en el mensaje del usuario. Devolvé UN objeto JSON válido según las reglas de Civitas Lab, sin Markdown ni explicaciones adicionales.';

export function isSafeModelId(value){
 return typeof value==='string'&&value.length<=96&&
  /^[a-z0-9][a-z0-9_.-]*(?:\/[a-z0-9][a-z0-9_.-]*)?(?::[a-z0-9][a-z0-9_.-]*)?$/i.test(value);
}
export function isProvider(value){return value==='ollama'||value==='gemini';}
function promptWithRepair(prompt,repair){
 return repair?prompt+'\n\nCORRECCIÓN DE FORMATO: '+repair+'\nDevolvé ÚNICAMENTE el objeto JSON de decisión válido.':prompt;
}
function requireText(raw,model){
 if(typeof raw!=='string'||!raw.trim()||raw.length>MAX_MODEL_TEXT)
  throw Error('Respuesta vacía o excesivamente grande para el modelo '+model+'.');
 return raw;
}
export async function installedOllamaModels(fetchImpl=fetch){
 let r;
 try{r=await fetchImpl(OLLAMA_ENDPOINT+'/api/tags',{redirect:'error',signal:AbortSignal.timeout(10000)});}
 catch{throw Error('Ollama local no está disponible en 127.0.0.1:11434.');}
 if(!r.ok)throw Error('Ollama devolvió HTTP '+r.status+' al consultar los modelos instalados.');
 const value=await r.json();
 if(!Array.isArray(value.models))throw Error('Respuesta inválida del catálogo de Ollama.');
 return new Set(value.models.flatMap(m=>[m.name,m.model]).filter(x=>typeof x==='string'));
}
export async function requestOllama({fetchImpl=fetch,model,prompt,repair='' }){
 if(!isSafeModelId(model))throw Error('Nombre de modelo local inválido.');
 const response=await fetchImpl(OLLAMA_ENDPOINT+'/api/chat',{
  method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},
  signal:AbortSignal.timeout(15*60*1000),
  body:JSON.stringify({model,format:'json',stream:false,think:false,keep_alive:'0',
   messages:[{role:'system',content:MODEL_SYSTEM_PROMPT},{role:'user',content:promptWithRepair(prompt,repair)}],
   options:{temperature:0.7,num_ctx:16384,num_predict:1200}})
 });
 if(!response.ok)throw Error('Ollama '+model+' devolvió HTTP '+response.status+'.');
 const data=await response.json();
 return {raw:requireText(data.message?.content,model),
  stats:{model:data.model||model,promptTokens:data.prompt_eval_count??null,outputTokens:data.eval_count??null,
   totalDurationNs:data.total_duration??null}};
}
export async function requestGemini({fetchImpl=fetch,model,prompt,repair='',apiKey}){
 if(!isSafeModelId(model)||!model.startsWith('gemini-'))
  throw Error('Para Gemini se requiere un identificador gemini-* válido.');
 if(typeof apiKey!=='string'||!apiKey.trim())throw Error('Falta GEMINI_API_KEY en el entorno local.');
 // Never put the key in URL, logs, saved metadata, or simulation artifacts.
 const url=GEMINI_ENDPOINT+encodeURIComponent(model)+':generateContent';
 let response;
 try{
  response=await fetchImpl(url,{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),
   headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},
   body:JSON.stringify({
    systemInstruction:{parts:[{text:MODEL_SYSTEM_PROMPT}]},
    contents:[{role:'user',parts:[{text:promptWithRepair(prompt,repair)}]}],
    generationConfig:{responseMimeType:'application/json',temperature:0.7,maxOutputTokens:1600}
   })
  });
 }catch{
  throw Error('No se pudo completar la solicitud oficial a Gemini (red o tiempo de espera).');
 }
 // Avoid printing response body: some API errors include request details.
 if(!response.ok){
  if(response.status===429)throw Error('Gemini devolvió 429: cuota agotada. El experimento se detuvo sin reintentos automáticos.');
  if(response.status===401||response.status===403)throw Error('Gemini devolvió HTTP '+response.status+': revisá la clave, el acceso y la configuración de facturación.');
  throw Error('Gemini devolvió HTTP '+response.status+'. No se efectuó un nuevo intento automático.');
 }
 let data;
 try{data=await response.json()}catch{throw Error('Gemini devolvió una respuesta de transporte que no era JSON.');}
 const parts=data?.candidates?.[0]?.content?.parts;
 const text=Array.isArray(parts)?parts.map(p=>typeof p.text==='string'?p.text:'').join(''):'';
 return {raw:requireText(text,model),
  stats:{model,finishReason:data?.candidates?.[0]?.finishReason??null,
   promptTokens:data?.usageMetadata?.promptTokenCount??null,
   outputTokens:data?.usageMetadata?.candidatesTokenCount??null,
   totalTokens:data?.usageMetadata?.totalTokenCount??null}};
}
