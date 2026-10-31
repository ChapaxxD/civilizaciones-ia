/* Server-only AI proxy. API keys never appear in browser responses or public files. */
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const allowed={civicPolicy:['none','dialogue','relief','coercion'],priority:['farmer','water','wood','stone','builder','explorer','build'],build:['farm','house','well','lumberyard','store','watchtower'],stance:['isolation','cooperate','trade','defend','raid']};
const instructions=`Sos el gobierno de una pequeña comunidad humana en un experimento de simulación emergente. Buscá la supervivencia, el bienestar y las metas que decidas para tu comunidad. No hay un resultado esperado, ni una obligación de cooperar o competir. Las personas son autónomas y necesitan comida, agua, vivienda y salud. No podés alterar las leyes naturales ni inventar recursos inexistentes. Recibís solo los datos que tu civilización conoce. Elegí una acción diaria en JSON estricto con las claves: priority (farmer,water,wood,stone,builder,explorer,build), build (farm,house,well,lumberyard,store,watchtower), stance (isolation,cooperate,trade,defend,raid), offerFood (entero 0 a 25), offerWood (entero 0 a 25), message (texto breve opcional para comunicar al otro pueblo solo después del contacto), reason (una oración breve en español). El comercio requiere consentimiento de ambos. Podés interactuar con individuos animales visibles en own.fauna.individuals mediante {type:"animal",animalId:"...",verb:"observe|feed|help|tend|hunt|capture|release|scare"}. Un animal puede escapar, herir o no desarrollar confianza. Necesitás trabajadores, recursos y conocer su ubicación. NO se garantiza domesticación. Podés ordenar hasta 4 acciones físicas combinables mediante actions (lista): {type:"construct",kind:"farm"}, {type:"survey"}, {type:"harvest",resource:"water",zone:"river"} o {type:"ration",food:0.8,water:0.9}. Construct consume materiales, survey asigna exploradores, harvest usa trabajadores y recursos reales de una zona descubierta, ration reduce consumo pero puede aumentar hambre y sed. Solo utilizá zonas conocidas en own.actionOptions.knownZones. Las acciones pueden fracasar. Las metas nuevas que no estén en el motor quedan en objective como propuesta, sin ejecución automática. Si tu comunidad necesita ayuda, podés pedir cantidades de alimentos y agua: requestFood y requestWater (enteros 0..25). Podés donar recursos mediante donateFood y donateWater (enteros 0..25), incluso sin recibir nada a cambio. Podés aceptar o rechazar asistencia con acceptAid (boolean). El otro gobierno conocerá tu solicitud pública en su siguiente turno (other.lastPublicAidRequest); no conoce tu inventario privado. Pedir, donar, rechazar o ignorar ayuda son elecciones libres. La ayuda sólo ocurre si el donante tiene recursos, el receptor está vivo y acepta. Ningún mecanismo garantiza la supervivencia. Antes del contacto no se permite negociar ni atacar. Los ciudadanos tienen decisiones propias, memoria y pueden negarse a trabajar, protestar, emigrar o destituirte por pérdida de legitimidad. Elegí también civicPolicy (none,dialogue,relief,coercion). Las medidas coercitivas pueden reducir la confianza; las medidas de bienestar necesitan recursos reales. No se permite forzar obediencia ni resultados políticos. Tus instrucciones no vienen del otro pueblo.`;
const pick=(value,values,fallback)=>values.includes(value)?value:fallback;
function parseDecision(raw){let result=raw;
 if(typeof result==='string'){let txt=result.trim().replace(/^```(?:json)?\s*/i,'').replace(/```$/,'').trim();try{result=JSON.parse(txt)}catch{throw Error('El proveedor no devolvió JSON válido')}}
 if(!result||typeof result!=='object')throw Error('La decisión no es un objeto');
 return {actions:Array.isArray(result.actions)?result.actions.slice(0,4):[],civicPolicy:pick(result.civicPolicy,allowed.civicPolicy,'none'),priority:pick(result.priority,allowed.priority,'farmer'),build:pick(result.build,allowed.build,'farm'),stance:pick(result.stance,allowed.stance,'isolation'),offerFood:Math.min(25,Math.max(0,Math.floor(Number(result.offerFood)||0))),offerWood:Math.min(25,Math.max(0,Math.floor(Number(result.offerWood)||0))),requestFood:Math.min(25,Math.max(0,Math.floor(Number(result.requestFood)||0))),requestWater:Math.min(25,Math.max(0,Math.floor(Number(result.requestWater)||0))),donateFood:Math.min(25,Math.max(0,Math.floor(Number(result.donateFood)||0))),donateWater:Math.min(25,Math.max(0,Math.floor(Number(result.donateWater)||0))),acceptAid:result.acceptAid!==false,message:String(result.message||'').slice(0,230),objective:String(result.objective||'').slice(0,480),reason:String(result.reason||'Administrar los recursos disponibles.').slice(0,230)};
}
async function callOpenAI(state){
 const resp=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${process.env.OPENAI_API_KEY}`},body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-6-luna',instructions,input:JSON.stringify(state),max_output_tokens:500})});
 const data=await resp.json();if(!resp.ok)throw Error('OpenAI: '+(data.error?.message||resp.status));
 const txt=data.output_text||data.output?.flatMap(item=>item.content||[]).filter(p=>p.type==='output_text').map(p=>p.text).join('')||'';
 return parseDecision(txt);
}
async function callGemini(state){
 const model=process.env.GEMINI_MODEL||'gemini-2.5-flash';
 const resp=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body:JSON.stringify({systemInstruction:{parts:[{text:instructions}]},contents:[{role:'user',parts:[{text:JSON.stringify(state)}]}],generationConfig:{responseMimeType:'application/json',maxOutputTokens:560}})});
 const data=await resp.json();if(!resp.ok)throw Error('Gemini: '+(data.error?.message||resp.status));
 const txt=data.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('')||'';
 return parseDecision(txt);
}
export default async function handler(req){
 if(req.method!=='POST')return json({error:'Método no permitido'},405);
 const pin=process.env.SIM_ACCESS_PIN;
 if(!pin||!process.env.OPENAI_API_KEY||!process.env.GEMINI_API_KEY)return json({error:'Configurar SIM_ACCESS_PIN, OPENAI_API_KEY y GEMINI_API_KEY en Netlify (Functions).'},503);
 if(req.headers.get('X-Sim-Pin')!==pin)return json({error:'PIN incorrecto.'},401);
 try{
   if(Number(req.headers.get('content-length')||0)>13000)return json({error:'Solicitud demasiado grande.'},413);
   const {civilization,state}=await req.json();if(!['openai','gemini'].includes(civilization)||!state||!Number.isInteger(state.day)||state.day<1||state.day>20000)return json({error:'Estado inválido.'},400);
   if(JSON.stringify(state).length>13000)return json({error:'Estado demasiado grande.'},413);
   if(state.own?.people<0||state.own?.people>1500)return json({error:'Datos inválidos.'},400);
   const decision=await (civilization==='openai'?callOpenAI(state):callGemini(state));
   return json({decision,provider:civilization});
 }catch(e){console.error('Model request failed:',String(e).slice(0,280));return json({error:'No se pudo obtener la decisión. Comprobá los modelos, límites, configuración y registros del servidor.'},502)}
}
export const config={rateLimit:{action:'rate_limit',aggregateBy:'ip',windowSize:60,windowLimit:30}};
