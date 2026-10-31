/* CIVITAS — informes gubernamentales exclusivos de cada aldea.
   Una semana = días simulados 1..7, 8..14, etc.
   Nunca rellenar datos históricos faltantes con el estado presente. */
import {BUILDINGS} from './engine.js';
import {animalSummary} from './fauna.js';
import {societySummary} from './society.js';
import {environmentSummary} from './ecology.js';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const round=v=>Math.round((Number(v)||0)*10)/10;
const fmt=v=>Number.isFinite(Number(v))?round(v).toLocaleString('es-PY',{maximumFractionDigits:1}):'—';
const TIME_KEYS=['food','water','wood','stone'];
const LABELS={food:'Alimentos',water:'Agua',wood:'Madera',stone:'Piedra'};
const iso=h=>String(h).padStart(2,'0')+':00';
export const weekOfDay=day=>Math.max(1,Math.ceil(Math.max(1,Number(day)||1)/7));
export const weekBounds=week=>({start:(week-1)*7+1,end:week*7});
export function availableWeeks(state){
 const last=weekOfDay(Math.max(1,Number(state.day||0)+(Number(state.hour||0)>0?1:0)));
 return Array.from({length:last},(_,i)=>last-i);
}
function oldArchive(state,id,week){return state.weeklyArchives?.[id]?.[week]||null;}
function factsNow(state,c){
 const humans=c.people||[];
 const mean=k=>humans.length?round(humans.reduce((sum,p)=>sum+(Number(p[k])||0),0)/humans.length):0;
 const complete=(c.buildings||[]).filter(x=>x.progress>=1);
 const discoveredZones=(c.ecology?.zones||[]).filter(z=>z.discovered).map(z=>({
  id:z.id,name:z.name,food:round(z.stock?.food),wood:round(z.stock?.wood),
  water:round(z.stock?.water),stone:round(z.stock?.stone),
  recovery:{food:round(z.renew?.food),water:round(z.renew?.water),wood:round(z.renew?.wood)},
  threat:z.threat
 }));
 const builds=(c.buildings||[]).map((b,i)=>({
  index:i+1,type:b.kind,name:BUILDINGS[b.kind]?.label||b.kind,
  progress:clamp(round((b.progress||0)*100),0,100),
  status:b.progress>=1?'terminado':'en ejecución',startedDay:b.startedDay??null}));
 const citizens=humans.map(p=>({
  name:p.name,age:round(p.age),role:p.role,health:round(p.health),
  hunger:round(p.hunger),thirst:round(p.thirst),happiness:round(p.happiness),
  trust:round(p.trust??75),civicAction:p.civicAction||'work'
 }));
 const fauna=animalSummary(c,state.seed);
 const eco=environmentSummary(c),soc=societySummary(c);
 return {
  population:humans.length,birthsCumulative:c.births||0,deathsCumulative:c.deaths||0,
  avgHealth:mean('health'),avgHappiness:mean('happiness'),avgHunger:mean('hunger'),avgThirst:mean('thirst'),
  protestors:humans.filter(x=>x.civicAction==='protest').length,workRefusals:humans.filter(x=>x.refusesWork||x.civicAction==='refuse').length,
  resources:Object.fromEntries(TIME_KEYS.map(k=>[k,round(c.resources?.[k]||0)])),
  autonomy:{government:soc.system,trust:soc.averageTrust,discontent:soc.unrest},knownZones:discoveredZones, // only current own society
  workers:{...c.allocation},citizens,buildings:builds,finishedBuildings:complete.length,
  knownEnvironment:eco,knownFauna:fauna,
  lastGovernmentDecision:c.lastDecision?{
   day:c.lastDecision.day,source:c.lastDecision.source,priority:c.lastDecision.priority,
   build:c.lastDecision.build,stance:c.lastDecision.stance,civicPolicy:c.lastDecision.civicPolicy,
   reason:c.lastDecision.reason,objective:c.lastDecision.objective||'',
   actions:c.lastDecision.actions||[]
  }:null
 };
}
function safeHistory(c,start,end){
 return (c.history||[]).filter(v=>Number.isInteger(v.day)&&v.day>=start&&v.day<=end)
  .map(v=>({day:v.day,population:v.population,food:v.food,water:v.water,wood:v.wood,stone:v.stone,wellbeing:v.wellbeing}));
}
function trends(rows){
 const end=rows.at(-1),first=rows[0];
 const values={};
 for(const key of ['population','food','water','wood','stone','wellbeing']){
  const a=Number(first?.[key]),b=Number(end?.[key]);
  values[key]=rows.length>=2&&Number.isFinite(a)&&Number.isFinite(b)
   ?{first:round(a),last:round(b),change:round(b-a),from:first.day,to:end.day}:null;
 }
 return values;
}
function reportsFor(state,id,start,end){
 const existing=(state.turnReports||[]).filter(r=>r.day>=start&&r.day<=end);
 return existing.flatMap(r=>r.reports||[]).filter(r=>r.civilization===id)
  .sort((a,b)=>a.day-b.day||a.startHour-b.startHour).map(r=>({
   day:r.day,startHour:r.startHour,endHour:r.endHour,priority:r.priority,
   newBuildings:r.newBuildings||[],finished:r.finished||[],orders:r.orders||[],
   net:r.net||{},events:r.events||[]
  }));
}
function eventsFor(state,id,start,end){
 // "world" public events only after day of first contact. Prior to that, no rival information.
 return (state.events||[]).filter(e=>e.day>=start&&e.day<=end&&
  (e.who===id||(e.who==='world'&&e.day>=state.contactDay&&/puente|contacto|ayuda humanitaria|intercambio/i.test(e.text||''))))
 .slice(0,28).map(e=>({day:e.day,hour:e.hour??0,type:e.type,text:String(e.text||'').slice(0,260)}));
}
export function buildWeeklyReport(state,id,week=weekOfDay(state.day+1),options={}){
 const c=state.civilizations?.find(x=>x.id===id);
 if(!c)throw Error('Civilización desconocida.');
 if(!Number.isInteger(week)||week<1||week>weekOfDay(state.day+(state.hour>0?1:0)||1))throw Error('Semana fuera del período simulado.');
 const previous=!options.forceRebuild?oldArchive(state,id,week):null;
 if(previous)return previous;
 const {start,end}=weekBounds(week);
 const lastCompleted=Math.min(end,state.day||0);
 const partial=state.day+1>=start&&state.day+1<=end&&Number(state.hour||0)>0;
 const activePeriod=week===weekOfDay(state.day+(state.hour>0?1:0)||1);
 const fullyRecorded=(!!options.forceRebuild&&state.day===end)||activePeriod;
 const daily=safeHistory(c,start,end);
 const turns=reportsFor(state,id,start,end);
 const events=eventsFor(state,id,start,end);
 const snapshot=fullyRecorded?factsNow(state,c):null;
 const turnSpan=turns.length,expectedCompleted=Math.max(0,lastCompleted-start+1);
 const eventsOldest=events.length?Math.min(...events.map(e=>e.day)):null;
 const coverage={
  daysWithHistory:daily.length,completedDays:expectedCompleted,
  turnsStored:turnSpan,
  expectedTurns:expectedCompleted*(state.mode==='manual'?4:1)+(activePeriod&&partial?(state.hour/6):0),
  note:!activePeriod?'Semana histórica sin archivo completo: solo se muestran datos que todavía existen en el historial.':
   'Informe de semana en curso: los indicadores actuales representan el estado al momento de exportar.',
  dailyIncomplete:daily.length<expectedCompleted,
  recentEventsLimited:events.length===28||turnSpan<expectedCompleted,
  eventsOldestDay:eventsOldest
 };
 const report={schema:'civitas-weekly-report-v1',civilization:id,name:c.name,week,
  period:{startDay:start,endDay:end,lastCompletedDay:lastCompleted,
   snapshotDay:fullyRecorded?state.day:null,snapshotHour:fullyRecorded?state.hour:null,
   complete:state.day>=end},
  scope:'Sólo la información propia y hechos públicos accesibles a esta civilización.',
  coverage,daily,trends:trends(daily),recentTurnResults:turns.slice(-28),
  knownEvents:events,asOfSnapshot:snapshot};
 return report;
}
export function archiveCompletedWeek(state){
 const day=Number(state.day||0);
 if(day<7||day%7!==0||Number(state.hour||0)!==0)return false;
 const week=weekOfDay(day);
 if(!state.weeklyArchives)state.weeklyArchives={};
 for(const c of state.civilizations){
  if(!state.weeklyArchives[c.id])state.weeklyArchives[c.id]={};
  if(!state.weeklyArchives[c.id][week]){
   state.weeklyArchives[c.id][week]=buildWeeklyReport(state,c.id,week,{forceRebuild:true});
  }
 }
 return true;
}
function describeTrend(trend){
 if(!trend)return 'No hay dos registros diarios suficientes para calcular una tendencia.';
 const sign=trend.change>0?'+':'';
 return fmt(trend.first)+' → '+fmt(trend.last)+' ('+sign+fmt(trend.change)+', días '+trend.from+'–'+trend.to+')';
}
const bulleted=(lines)=>lines.length?lines.map(x=>'- '+x).join('\n'):'- Sin datos suficientes registrados.';
export function weeklyMarkdown(r){
 const p=r.period,s=r.asOfSnapshot,t=r.trends,events=r.knownEvents||[];
 const lines=[
 '# Informe semanal de gobierno — '+r.name,
 '**Semana '+r.week+' · días '+p.startDay+'–'+p.endDay+'**',
 'Días completados hasta este informe: '+p.lastCompletedDay+'. Estado: '+(p.complete?'semana cerrada':'semana en desarrollo')+'.',
 'Alcance: '+r.scope,
 '',
 '## 1. Evolución de la población y recursos',
 '- Habitantes: '+describeTrend(t.population),
 '- Alimentos: '+describeTrend(t.food),
 '- Agua: '+describeTrend(t.water),
 '- Madera: '+describeTrend(t.wood),
 '- Piedra: '+describeTrend(t.stone),
 '- Bienestar: '+describeTrend(t.wellbeing),
 '- Datos diarios conservados: '+r.coverage.daysWithHistory+' de '+r.coverage.completedDays+' días completos de este período.',
 '',
 '## 2. Estado detallado al cierre del informe',
 ];
 if(s){
  lines.push('- Momento de la fotografía: día '+p.snapshotDay+', '+iso(p.snapshotHour)+'.',
   '- Población: '+s.population+' habitantes. Salud media '+fmt(s.avgHealth)+'%; bienestar '+fmt(s.avgHappiness)+'%; hambre media '+fmt(s.avgHunger)+'%; sed media '+fmt(s.avgThirst)+'%.',
   '- Gobierno: '+s.autonomy.government+'. Confianza '+fmt(s.autonomy.trust)+'; inconformidad '+fmt(s.autonomy.discontent)+'. Protestando: '+s.protestors+'; rechazando trabajo: '+s.workRefusals+'.',
   '- Reservas: '+TIME_KEYS.map(k=>LABELS[k]+' '+fmt(s.resources[k])).join(' · ')+'.',
   '- Trabajadores asignados: '+Object.entries(s.workers).map(([k,v])=>k+' '+v).join(', ')+'.',
   '- Construcciones terminadas: '+s.finishedBuildings+'; pendientes: '+s.buildings.filter(b=>b.progress<100).length+'.',
   '',
   '### Proyectos y edificios',
   bulleted(s.buildings.map(b=>b.name+' #'+b.index+': '+b.progress+'% ('+b.status+')')),
   '',
   '### Ciudadanos y situación individual',
   bulleted(s.citizens.map(v=>v.name+' — '+v.role+', edad '+fmt(v.age)+', salud '+fmt(v.health)+'%, bienestar '+fmt(v.happiness)+'%, hambre '+fmt(v.hunger)+'%, sed '+fmt(v.thirst)+'%, confianza '+fmt(v.trust)+'%, conducta '+v.civicAction)),
   '',
   '### Entorno conocido',
   '- Exploración '+fmt(s.knownEnvironment.exploration)+'. Suelo '+fmt(s.knownEnvironment.soil)+'%. Zonas descubiertas '+s.knownEnvironment.zonesDiscovered+'/'+s.knownEnvironment.zonesTotal+'.',
   bulleted(s.knownZones.map(a=>a.name+' ('+a.id+'): alimento '+fmt(a.food)+', agua '+fmt(a.water)+', madera '+fmt(a.wood)+', piedra '+fmt(a.stone)+', riesgo '+fmt(a.threat)+'; regeneración diaria teórica: alimento '+fmt(a.recovery.food)+', agua '+fmt(a.recovery.water)+', madera '+fmt(a.recovery.wood))),
   '',
   '### Fauna que conoce el gobierno',
   '- Conocidos '+s.knownFauna.known+'; salvajes '+s.knownFauna.wild+'; cautivos '+s.knownFauna.captive+'; habituados '+s.knownFauna.accustomed+'; heridos '+s.knownFauna.injured+'.',
   bulleted(s.knownFauna.individuals.map(a=>a.id+' — '+a.species+', '+a.zone+', '+a.status+', salud '+fmt(a.health)+'%, confianza '+fmt(a.trust)+'%, miedo '+fmt(a.fear)+'%, estado '+a.state)),
   '',
   '### Estrategia declarada por el gobernante',
   s.lastGovernmentDecision?'- Objetivo: '+(s.lastGovernmentDecision.objective||'No definido')+
    '\n- Motivo de la última decisión: '+(s.lastGovernmentDecision.reason||'Sin motivo escrito')+
    '\n- Prioridad: '+s.lastGovernmentDecision.priority+
    '\n- Acciones de la última decisión: '+JSON.stringify(s.lastGovernmentDecision.actions):'- Aún no se registró una decisión.');
 }else{
  lines.push('No existe una fotografía histórica completa conservada para el final de esta semana.',
   'No se sustituyen recursos, ciudadanos, proyectos ni animales históricos con los valores actuales.',
   'Para informes completos de semanas futuras, CIVITAS archiva automáticamente una fotografía al terminar cada séptimo día.');
 }
 if(s){
  const foodDays=s.population?s.resources.food/(s.population*.87):0;
  const waterDays=s.population?s.resources.water/(s.population*1.18):0;
  const alerts=[];
  if(s.population&&foodDays<3)alerts.push('Reservas de alimentos para '+fmt(foodDays)+' días al consumo nominal actual, sin nueva producción.');
  if(s.population&&waterDays<3)alerts.push('Reservas de agua para '+fmt(waterDays)+' días al consumo nominal actual, sin nueva recolección.');
  if(s.avgHealth<65)alerts.push('Salud media baja ('+fmt(s.avgHealth)+'%).');
  if(s.protestors||s.workRefusals)alerts.push('Conflicto social: '+s.protestors+' manifestantes y '+s.workRefusals+' rechazos de trabajo.');
  if(s.knownFauna.injured)alerts.push('Se conocen '+s.knownFauna.injured+' animales heridos o debilitados.');
  if(s.buildings.some(b=>b.progress<100))alerts.push('Existen '+s.buildings.filter(b=>b.progress<100).length+' construcciones pendientes de finalizar.');
  lines.push('','## 3. Observaciones estratégicas basadas en datos',
   '- Autonomía alimentaria estimada sin producción adicional: '+fmt(foodDays)+' días.',
   '- Autonomía hídrica estimada sin recolección adicional: '+fmt(waterDays)+' días.',
   bulleted(alerts.length?alerts:['Sin alertas automáticas de los umbrales básicos. No significa ausencia de riesgos.']));
 }
 lines.push('','## 4. Acciones y resultados del motor disponibles',
  '- Turnos detallados guardados: '+r.coverage.turnsStored+' de aproximadamente '+r.coverage.expectedTurns+'.',
  '- Los saldos netos de recursos por turno NO son producción bruta ni representan la totalidad de ingresos o gastos.',
  bulleted(r.recentTurnResults.slice(-14).map(x=>
   'Día '+x.day+' '+iso(x.startHour)+'–'+iso(x.endHour)+
   ': prioridad '+(x.priority||'—')+'; saldos '+TIME_KEYS.map(k=>k+' '+(x.net[k]>0?'+':'')+fmt(x.net[k])).join(', ')+
   '; obras iniciadas '+(x.newBuildings.join(', ')||'ninguna')+
   '; terminadas '+(x.finished.join(', ')||'ninguna'))),
  '',
  '## 5. Acontecimientos conocidos',
  bulleted(events.slice(0,18).map(e=>'Día '+e.day+' '+iso(e.hour)+' — '+e.text)),
  '',
  '## 6. Límites y calidad de datos',
  '- '+r.coverage.note,
  '- Algunos eventos y turnos antiguos pueden no estar disponibles por límites de retención del navegador.',
  '- Las tendencias se basan en fotografías diarias conservadas, no representan ingresos ni gastos brutos.',
  '- La descripción libre de la IA no se considera un hecho ejecutado por el motor.',
  '- No incluye las reservas privadas del otro pueblo ni animales de territorios desconocidos.',
  '',
  '## 7. Indicaciones para la próxima consulta de gobierno',
  'Utilizá este informe como contexto estratégico histórico. Para emitir órdenes de las próximas seis horas, pedí también la situación JSON actual del turno. No inventes información ausente. Proponé decisiones dentro de las acciones físicas que CIVITAS LAB permite.',
  '');
 return lines.join('\n');
}
