/* CIVITAS — modo consulta manual. No llama a ninguna API.
   Las decisiones deben recibirse de conversaciones externas y son transferidas por el usuario. */
import {summaryForAI,continuePolicy} from './engine.js';
import {societySummary} from './society.js';
import {validateActions} from './actions.js';
import {MESSAGE_LIMIT} from './contact.js';
import {validateDeveloperNote,NOTE_TYPES,NOTE_LIMITS} from './developer-mailbox.js';
import {validateLaborPlan,validateRestPlan,LABOR_ROLES} from './labor.js';
export const OPTIONS={
 priority:['farmer','water','wood','stone','builder','explorer','build'],
 build:['farm','house','well','lumberyard','store','watchtower'],
 stance:['isolation','cooperate','trade','defend','raid'],
 civicPolicy:['none','dialogue','relief','coercion']
};
export const LABELS={
 priority:{farmer:'Agricultura',water:'Recolectar agua',wood:'Madera',stone:'Piedra',builder:'Construir',explorer:'Explorar',build:'Construcción'},
 build:{farm:'Granja',house:'Casa',well:'Pozo',lumberyard:'Aserradero',store:'Depósito',watchtower:'Torre defensiva'},
 stance:{isolation:'Aislamiento',cooperate:'Cooperar',trade:'Comerciar',defend:'Defender',raid:'Incursionar'},
 civicPolicy:{none:'No intervenir',dialogue:'Diálogo',relief:'Asistencia social',coercion:'Medidas coercitivas'}
};
const qty=v=>Number.isSafeInteger(v)&&v>=0&&v<=25?v:null;
export function parseManualJSON(raw){
 let str=String(raw||'').trim();
 if(str.startsWith('```'))str=str.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim();
 let obj;
 try{obj=JSON.parse(str)}catch{throw Error('Pegá únicamente un objeto JSON válido, no una respuesta en texto libre.');}
 return validateManualDecision(obj);
}
export function validateManualDecision(obj){
 if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error('La decisión debe ser un objeto JSON.');
 for(const key of ['priority','build','stance'])if(!OPTIONS[key].includes(obj[key]))throw Error('La opción '+key+' falta o no es válida.');
 if(obj.civicPolicy!==undefined&&!OPTIONS.civicPolicy.includes(obj.civicPolicy))throw Error('civicPolicy no es válido.');
 if(typeof obj.reason!=='string'||!obj.reason.trim())throw Error('Falta explicar la decisión en reason.');
 if(obj.message!==undefined&&typeof obj.message!=='string')throw Error('El campo message debe ser texto.');
 if(obj.objective!==undefined&&obj.objective!==null&&typeof obj.objective!=='string')throw Error('El campo objective debe ser texto.');
 if(typeof obj.objective==='string'&&obj.objective.length>480)throw Error('El campo objective supera el máximo de 480 caracteres.');
 if(obj.acceptAid!==undefined&&typeof obj.acceptAid!=='boolean')throw Error('El campo acceptAid debe ser booleano (true o false).');
 if((obj.message||'').length>MESSAGE_LIMIT)throw Error('El mensaje supera el máximo de '+MESSAGE_LIMIT+' caracteres ('+obj.message.length+'). Pedile a la IA que lo reduzca; no se cortará automáticamente.');
 const developerNote=validateDeveloperNote(obj.developerNote);
 const laborPlan=Object.hasOwn(obj,'laborPlan')?validateLaborPlan(obj.laborPlan):undefined;
 const restPlan=Object.hasOwn(obj,'restPlan')?validateRestPlan(obj.restPlan):undefined;
 const d={actions:validateActions(obj.actions),developerNote,laborPlan,restPlan,priority:obj.priority,build:obj.build,stance:obj.stance,civicPolicy:obj.civicPolicy||'none',reason:obj.reason.trim().slice(0,230),objective:obj.objective??'',
   message:obj.message||'',acceptAid:obj.acceptAid??true};
 for(const k of ['offerFood','offerWood','requestFood','requestWater','donateFood','donateWater']){
  const n=qty(obj[k]===undefined?0:obj[k]);
  if(n===null)throw Error(k+' debe ser un entero de 0 a 25.');
  d[k]=n;
 }
 return d;
}
export function pendingManual(state){
 if(!state.manual||state.manual.day!==state.day+1||state.manual.hour!==Number(state.hour||0))state.manual={day:state.day+1,hour:Number(state.hour||0),decisions:{}};
 return state.manual;
}
export function continuation(state,id){
 const c=state.civilizations.find(x=>x.id===id);
 if(!c||!manualNeeded(state).includes(id))throw Error('No hay gobierno activo para continuar.');
 return validateManualDecision(continuePolicy(c));
}
export function manualNeeded(state){
 return state.civilizations.filter(c=>c.people.length>0&&societySummary(c).system==='ai').map(c=>c.id);
}
export function buildManualPrompt(state,id){
 const c=state.civilizations.find(x=>x.id===id);
 if(!c)throw Error('Civilización inexistente');
 if(!manualNeeded(state).includes(id))throw Error('El consejo ciudadano o una comunidad extinta no necesita instrucciones de la IA');
 const data=summaryForAI(state,id);
 // This describes the available government actions, not an invented response.
 const title=id==='openai'?'ChatGPT':'Gemini';
 return [
  'CIVITAS LAB — VOS GOBERNÁS LA CIVILIZACIÓN '+title.toUpperCase(),
  'Este es un experimento de simulación, no una historia con resultados escritos.',
  'Actuá como gobernante: tu objetivo, tus valores y tus prioridades quedan a tu criterio.',
  'Tus habitantes tienen autonomía; pueden desobedecerte, protestar y reemplazar tu gobierno.',
  'BUZÓN DEL DESARROLLADOR: podés enviar libremente una nota si detectás una limitación real del motor, un fallo, una mejora o una pregunta técnica. El buzón es privado para la persona que desarrolla el experimento y funciona incluso antes del contacto entre pueblos. No se trata de un mensaje diplomático.',
  'El campo opcional es developerNote: {type:"limitation",title:"Lo que no permite el motor",detail:"Qué intentaste hacer y qué limitación concreta encontraste",proposal:"Qué regla o mecánica considerarías incorporar"}.',
  'Valores de developerNote.type: '+NOTE_TYPES.join(', ')+'. Máximos: title '+NOTE_LIMITS.title+' caracteres, detail '+NOTE_LIMITS.detail+', proposal '+NOTE_LIMITS.proposal+'. Podés omitir developerNote o usar null; no hace falta reportar nada cada turno.',
  'Tus informes se registran como sugerencias que un humano revisará. NO son órdenes, no modifican automáticamente las leyes y no implican que el desarrollador vaya a aceptar o implementar tu propuesta.',
  'Vas a encontrar en developerMailbox.reviewReceipts las respuestas o estados que el desarrollador haya decidido compartir CONTIGO. No conocés las notas de la otra civilización. Podés seguir gobernando mientras se revisan.',
  'ETAPA LABORAL: ahora podés decidir el reparto de tus trabajadores adultos sanos con laborPlan:{farmer:3,water:2,wood:2,stone:1,builder:1,explorer:1}. Los seis campos son obligatorios si usás laborPlan; números enteros no negativos. Se interpretan como proporciones deseadas: si tu población cambia, el motor ajustará las cantidades sin inventar trabajadores. Consultá own.labor.eligible y own.labor.actual para conocer la distribución real.',
  'No hay mínimos obligatorios de agricultores o encargados de agua cuando elegís laborPlan. Podés asignar todo a construcción, pero el pueblo podría sufrir escasez y descontento. Si omitís laborPlan, conserva el último que elegiste; usá laborPlan:null para regresar al reparto automático.',
  'DESCANSO Y FATIGA: restPlan:2 deja descansar a 2 adultos durante el siguiente turno de 6 horas. restPlan:0 significa ninguno; restPlan:null activa rotación automática por cansancio. Omitir el campo conserva la política anterior. El motor prioriza a quienes tienen más fatiga. Consultá own.labor.resting, averageFatigue e individuals (energy, fatigue, workStreak, secondarySkills). La vivienda y las necesidades básicas influyen en la recuperación; el agotamiento reduce la producción.',
   'El reporte own.labor.lastProductivity registra la PRODUCCIÓN REAL por oficio de las últimas 6 horas: trabajadores disponibles, producción total, producción por trabajador, multiplicador de habilidad aplicado y experiencia ganada. El historial breve own.labor.productivityHistory permite comparar turnos. Recursos netos pueden ser menores por consumo o mayores por comercio; NO confundas un cambio de inventario con producción.',
  'Los habitantes acumulan experiencia solo al realizar trabajos productivos y la experiencia mejora modestamente su eficiencia. No controlás la voluntad individual: enfermedad y protestas pueden reducir la producción. El reparto de personas prioriza mantener sus oficios y habilidades previas. No inventes mano de obra.',
  'Podés diseñar estrategias complejas y proponer nuevas instituciones, tecnologías o proyectos en objective. Sin embargo, el motor actual SOLO ejecuta las acciones que puede validar físicamente. Una idea nueva es una propuesta, NO una acción ya realizada.',
  'NO inventes recursos, eventos ni leyes. Solo se ejecutan las acciones autorizadas.',
  'La situación de abajo es lo único que tu gobierno conoce en el día indicado.',
  'Si el contacto no está habilitado, NO sabés qué sucede en la otra civilización.',
  'Podés elegir cooperación, comercio, ataques o pedir/donar ayuda al existir contacto; nada garantiza el éxito.',
  'Este turno representa las próximas 6 horas, no un día completo. Podés mantener tu plan o cambiarlo.',
  'Podés explorar indefinidamente: {type:"survey",direction:"inland"} o dirección "north"/"south". Las regiones descubiertas son finitas por sector, pero la frontera se puede seguir ampliando.',
  'Construcciones pueden elegir zona conocida: {type:"construct",kind:"house",zone:"exp-1-p0"}; no existe máximo global fijo de edificios, pero se necesita suelo libre y materiales.',
  'Si deseás encontrar a la otra comunidad pronto, podés ordenar {type:"bridge"}; requiere 8 unidades de madera y 3 de piedra, y trabajadores constructores. Un pequeño puente puede completarse en 2 turnos de 6 horas. No es obligatorio construirlo.',
  'Antes de terminar el puente no podés conocer ni enviar mensajes a la otra civilización. Una vez construido, podés escribir libremente en message para iniciar una conversación; las palabras que elijas serán las que realmente aparezcan en el registro.',
  'LÍMITE ESTRICTO de message: máximo '+MESSAGE_LIMIT+' caracteres, incluyendo espacios y signos. No superes ese tamaño. Podés escribir párrafos y mensajes diplomáticos completos dentro de ese máximo. Si querés decir más, repartilo en varios turnos. El simulador rechaza mensajes demasiado largos en lugar de recortarlos.',
  'Podés agregar hasta CUATRO acciones combinables en actions: [{type:"construct",kind:"farm"},{type:"survey"},{type:"harvest",resource:"water",zone:"river"},{type:"ration",food:0.8,water:0.9}].',
  'También podés elegir una acción con animales: {type:"animal",animalId:"ID_VISTO_EN_own.fauna.individuals",verb:"observe"}. Verbos: observe,feed,help,tend,hunt,capture,release,scare.',
  'Los animales son individuos persistentes: ayuda y captura pueden fallar, el lobo puede herir, caza puede fallar, confianza y miedo importan. No hay domesticación automática. Solo podés intervenir sobre animales conocidos y necesitás exploradores libres.',
  'PRIMERA MEJORA PROPUESTA POR CHATGPT: las obras en own.buildings ahora incluyen buildingId estable y progressPercent. Para concentrar constructores en una obra ya iniciada, enviá {type:"work_on",buildingId:3} (usá el ID real de una obra incompleta). No se crea ningún edificio ni se vuelven a cobrar materiales. Incluí priority:"builder" para aumentar el personal disponible. Se aplica al turno actual y podés elegir otra obra en el próximo.',
  'La acción {type:"construct",kind:"farm"} SIEMPRE inicia una obra nueva; si lo que querés es terminar una granja ya existente, elegí work_on con su buildingId.',
  'Las obras sin prioridad pueden seguir avanzando lentamente cuando hay constructores. No inventes avances: consultá los porcentajes reales en el siguiente JSON.',
  'Cada tipo tiene reglas reales: construct usa madera/piedra y necesita obreros para completarse; survey destina exploradores; harvest necesita trabajadores y stock en una zona conocida; ration reduce consumo pero aumenta necesidades humanas.',
  'Solo usá una zona listada como conocida en own.actionOptions.knownZones. Los planes complejos pueden requerir varios turnos y las acciones pueden fracasar.',
  'IMPORTANTE: respondé ÚNICAMENTE un objeto JSON, sin texto ni comentarios adicionales.',
  'Campos obligatorios: priority ('+OPTIONS.priority.join(',')+'), build ('+OPTIONS.build.join(',')+'), stance ('+OPTIONS.stance.join(',')+'), reason (explicación breve en español).',
  'Campos opcionales: actions (lista de hasta 4 órdenes físicas válidas), objective (plan de largo plazo en texto libre, máximo 480 caracteres; no crea mecánicas nuevas), civicPolicy ('+OPTIONS.civicPolicy.join(',')+'), offerFood,offerWood,requestFood,requestWater,donateFood,donateWater (cada uno entero 0..25), acceptAid (boolean), message (mensaje público de hasta '+MESSAGE_LIMIT+' caracteres), laborPlan (reparto opcional por seis oficios), restPlan (adultos que descansan o null), developerNote (nota opcional y privada para el desarrollador).',
  'Un pedido humanitario no obliga al otro gobernante. Una donación no exige intercambio.',
  'Si tu consejo ciudadano reemplazó tu gobierno, ya no tomás decisiones por ese pueblo.',
  '',
  'ESTADO DEL MUNDO PARA TU GOBIERNO — NO MODIFIQUES ESTOS DATOS:',
  JSON.stringify(data,null,2),
  '',
  'Respondé solamente el JSON de tu decisión para el día '+data.day+', desde las '+String(data.hour).padStart(2,'0')+':00 hasta las '+String(data.hour+6).padStart(2,'0')+':00.'
 ].join('\n');
}
