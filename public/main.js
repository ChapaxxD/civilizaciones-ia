import {createWorld,advanceDay,advanceShift,summaryForAI,FACTIONS,housing,BUILDINGS} from './engine.js';
import {initWorld} from './world.js';
import {captureTurn,completeTurn,projectPortfolio,reportCaption} from './reports.js';
import {environmentSummary} from './ecology.js';
import {sceneFacts} from './visual-state.js';
import {ensureFauna,animalSummary,SPECIES} from './fauna.js';
import {societySummary} from './society.js';
import {ACTION_EXAMPLES,validateActions} from './actions.js';
import {availableWeeks,weekBounds,buildWeeklyReport,weeklyMarkdown,archiveCompletedWeek} from './weekly.js';
import {OPTIONS,LABELS,parseManualJSON,validateManualDecision,pendingManual,manualNeeded,buildManualPrompt,continuation} from './manual.js';
import {frontierStatus} from './frontier.js';
import {settlementCapacity} from './settlement.js';
import {laborSummary,LABOR_ROLES} from './labor.js';
import {ensureBridge,hasContact,bridgeSummary,dialogueSummary,MESSAGE_LIMIT} from './contact.js';
import {NOTE_TYPES,NOTE_STATUS,NOTE_LIMITS,ensureMailbox,reviewDeveloperNote,mailboxSummary} from './developer-mailbox.js';
import {isValidSaveState,loadInitialSave} from './save-validation.js';
import {governorName,renameGovernors,modelChatUrl,GOVERNOR_IDS} from './governor-names.js';
const $=id=>document.getElementById(id);
// Visible only on Netlify's PR preview aliases; never in production.
const previewDeploy=/^deploy-preview-\d+--/.test(window.location.hostname);
if(previewDeploy)$('preview-alert').hidden=false;
const KEY='civitas-save-v2';
const RECOVERY_KEY=KEY+'-recovery';
const newVisitor=localStorage.getItem(KEY)===null;
const loadedSave=loadInitialSave(localStorage.getItem(KEY),createWorld);
let state=loadedSave.state;
let saveBlocked=false;
if(loadedSave.recovered&&loadedSave.backup!==null){try{localStorage.setItem(RECOVERY_KEY,loadedSave.backup);}catch{saveBlocked=true;}}
const recoveryButton=$('recovery-btn');
if(loadedSave.recovered&&!saveBlocked&&recoveryButton)recoveryButton.hidden=false;
let playing=false,busy=false,timer=null;let accessPin=sessionStorage.getItem('civitas-access-pin')||'';
let view;
const describePriority={farmer:'Agricultura',food:'Agricultura',water:'Agua',wood:'Madera',stone:'Piedra',build:'Construcción',builder:'Construcción',explorer:'Exploración'};
const describeStance={isolation:'Aislamiento',cooperate:'Cooperar',trade:'Comerciar',defend:'Defender',raid:'Incursionar'};
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),5500)}
function save(){if(saveBlocked){toast('No se guardaron cambios: importá una partida válida o reiniciá el experimento.');return;}try{localStorage.setItem(KEY,JSON.stringify(state))}catch{toast('Almacenamiento lleno: exportá la partida para conservarla.')}}
function escapeHTML(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

function renderLabor(c){
 const data=laborSummary(c),id=c.id;
 $(id+'-labor-count').textContent=data.assigned+' trabajando · '+data.resting+' descansando · fatiga media '+Math.round(data.averageFatigue)+'% · '+(data.governmentPlan?'Plan del gobierno':'Reparto automático');
 const icons={farmer:'🌾',water:'💧',wood:'🪵',stone:'🪨',builder:'🛠',explorer:'🧭'};
 $(id+'-labor-roles').innerHTML=LABOR_ROLES.map(role=>{
  const skill=data.skills[role];
  return '<span class="labor-role" title="'+escapeHTML(skill.label)+' · Experiencia media '+skill.meanExperience+
   '/100 · Rendimiento '+Math.round(skill.efficiency*100)+'%">'+icons[role]+
   ' '+data.actual[role]+' <small>Exp. '+skill.meanExperience+'</small></span>';
 }).join('');
 const report=data.lastProductivity;
 const target=$(id+'-labor-productivity');
 if(!report){target.textContent='Todavía no hay medición del turno. La primera aparecerá después de avanzar seis horas.';}
 else{
  const label=document.createElement('p');label.className='labor-report-intro';
  label.textContent='Día '+report.day+' · Turno hasta '+String(report.hour).padStart(2,'0')+':00 · Valores medidos por el motor';
  const grid=document.createElement('div');grid.className='labor-production-grid';
  for(const role of LABOR_ROLES){
   const row=report.roles?.[role];if(!row)continue;
   const item=document.createElement('div');item.className='labor-productivity-item';
   const heading=document.createElement('strong');heading.textContent=(icons[role]||'')+' '+row.label+' · '+row.workers+' trabajando';
   const total=document.createElement('span');total.textContent='Producción: '+row.total+' '+row.unit;
   const per=document.createElement('span');per.textContent='Por trabajador: '+row.perWorker+' · Habilidad: '+Math.round((row.skillMultiplier??1)*100)+'% · Fatiga: '+Math.round((row.fatigueMultiplier??1)*100)+'%';
   const experience=document.createElement('span');experience.textContent='Experiencia ganada: +'+row.experienceEarned;
   item.append(heading,total,per,experience);grid.appendChild(item);
  }
  const note=document.createElement('p');note.className='labor-report-note';
  note.textContent='La producción no es igual al cambio neto de inventario: se excluyen consumo, intercambio, donaciones y caza. Construcción y exploración se miden como avance.';
  target.replaceChildren(label,grid,note);
 }
 const list=$(id+'-labor-roster');list.replaceChildren();
 for(const p of data.individuals){
  const line=document.createElement('span');
  const secondary=p.secondarySkills?.length?' · otras: '+p.secondarySkills.map(x=>(data.skills[x.role]?.label||x.role)+' '+x.experience).join(', '):'';
   const energyChange=p.fatigueDelta===null?'':p.resting?' · recuperó '+Math.abs(p.fatigueDelta)+' puntos':' · fatiga '+(p.fatigueDelta>0?'+':'')+p.fatigueDelta;
   line.textContent=p.name+' · '+(p.resting?'Descanso':data.skills[p.role]?.label)+' · energía '+Math.round(p.energy)+'%'+energyChange+
    ' · exp. '+p.experience+' (nivel '+p.level+', avance '+p.progressToNextLevel+'%)'+secondary+
    (p.refusesWork?' · sin trabajar':'');
  list.appendChild(line);
 }
}

function renderProjects(c){
 const id=c.id, portfolio=projectPortfolio(c), list=$(id+'-projects');
 $(id+'-project-count').textContent=portfolio.active.length+' en obra · '+portfolio.completedTotal+' completadas';
 const active=portfolio.active.map(p=>`<div class="project-item${p.prioritized?' project-focused':''}">
  <div class="project-top"><span class="project-name">${escapeHTML(p.name)} #${p.id}</span><span class="project-state">${p.progress}% · ${p.prioritized?'Prioridad del turno':'En construcción'}</span></div>
  <div class="project-bar"><div style="width:${p.progress}%"></div></div>
  <div class="project-note">Progreso real registrado por el motor${p.startedDay!==null?' · Iniciada día '+p.startedDay:''}</div>
 </div>`).join('');
 const finished=portfolio.complete.map(p=>`<div class="project-item complete"><div class="project-top"><span class="project-name">${escapeHTML(p.name)} #${p.id}</span><span class="project-state">✓ 100% · Terminada</span></div></div>`).join('');
 list.innerHTML=active+(active.length?'':'<p class="project-empty">No hay obras en ejecución.</p>')+
  '<div class="project-complete-summary">EDIFICIOS TERMINADOS: '+portfolio.completedTotal+'</div>'+
  finished;
}
function renderOutcomes(c){
 const id=c.id, r=c.lastTurnReport;
 $(id+'-outcome-time').textContent=r?reportCaption(r):'—';
 if(!r){$(id+'-outcome').innerHTML='<p class="outcome-empty">La partida continúa normalmente. Los resultados detallados aparecerán después del próximo turno; los edificios antiguos mantienen su progreso.</p>';return;}
 const net=r.net||{},orderCount=(r.orders||[]).length;
 const numbers=[['🌾','food'],['💧','water'],['🪵','wood'],['🪨','stone']];
 const delta=key=>{let n=Number(net[key])||0;return (n>0?'+':'')+n.toLocaleString('es-PY',{maximumFractionDigits:1})};
 const deltas=numbers.map(([ico,key])=>`<div class="outcome-delta"><span>${ico} Saldo</span><strong class="${net[key]>0?'positive':net[key]<0?'negative':''}">${escapeHTML(delta(key))}</strong></div>`).join('');
 const bullets=[...(r.newBuildings||[]).map(p=>'Se inició '+p+'.'),
  ...(r.finished||[]).map(p=>'Se completó '+p+'.'),
  ...(r.events||[]).map(e=>({text:e.text,type:e.type}))].slice(0,8);
 const entries=bullets.length?'<ul class="outcome-list">'+bullets.map(v=>{
   const event=typeof v==='string'?{text:v,type:'good'}:v;
   return '<li class="'+(event.type==='danger'?'danger':'')+'">'+escapeHTML(event.text)+'</li>';
 }).join('')+'</ul>':'<p class="outcome-empty">No se registraron obras, incidentes ni recolecciones especiales durante este turno.</p>';
 $(id+'-outcome').innerHTML='<div class="outcome-intro">Órdenes físicas recibidas: <b>'+orderCount+
 '</b> · Población: <b>'+(r.populationDelta>0?'+':'')+r.populationDelta+'</b> · Resultado de la simulación</div>'+
 '<div class="outcome-deltas">'+deltas+'</div>'+entries+
 '<div class="outcome-warning">Los saldos muestran cambios netos (producción menos consumo y gastos). Una intención escrita por la IA no cuenta como obra realizada.</div>';
}
function renderFauna(c){
 const id=c.id,info=animalSummary(c,state.seed),items=info.individuals;
 $(id+'-fauna-count').textContent=info.known+' conocidos · '+info.captive+' cautivos · '+info.accustomed+' habituados';
 if(!items.length){$(id+'-fauna').innerHTML='<span class="fauna-none">Todavía no se han detectado animales.</span>';return;}
 $(id+'-fauna').innerHTML=items.slice(0,8).map(a=>{
   const labels={wild:'Salvaje',captive:'En cuidado',accustomed:'Habituado'};
   return '<button class="fauna-chip" type="button" data-faction="'+escapeHTML(id)+'" data-animal="'+escapeHTML(a.id)+'">'+
    '<span class="fauna-icon">'+({wolf:'🐺',goat:'🐐',deer:'🦌',rabbit:'🐇'}[a.species]||'🐾')+'</span>'+
    '<span><strong>'+escapeHTML(SPECIES[a.species]?.label||a.species)+'</strong><small>'+escapeHTML(labels[a.status]||a.status)+' · Salud '+Math.round(a.health)+'%</small></span>'+
    '</button>';
 }).join('')+(items.length>8?'<span class="fauna-none">+'+(items.length-8)+' animales más en el contexto de la IA</span>':'');
 for(const button of $(id+'-fauna').querySelectorAll('[data-animal]')){
  button.addEventListener('click',()=>{
   const animal=ensureFauna(c,state.seed).find(a=>a.id===button.dataset.animal);
   if(animal)inspectAnimal({c,a:animal});
  });
 }
}
function card(c){
 renderFauna(c);renderLabor(c);
 renderProjects(c);renderOutcomes(c);
 const id=c.id,avg=c.people.length?Math.round(c.people.reduce((a,p)=>a+p.happiness,0)/c.people.length):0;
 $(id+'-pop').textContent=c.people.length;$(id+'-well').textContent=avg+'%';$(id+'-buildings').textContent=c.buildings.filter(b=>b.progress===1).length;
 const rs=[['🌾','Alimento','food'],['💧','Agua','water'],['🪵','Madera','wood'],['🪨','Piedra','stone']];
 $(id+'-resources').innerHTML=rs.map(([icon,label,key])=>`<div class="resource"><span>${icon} ${label}</span><strong>${Math.round(c.resources[key]||0)}</strong></div>`).join('');
 const eco=environmentSummary(c),soc=societySummary(c),frontier=frontierStatus(c),capacity=settlementCapacity(c);
 $(id+'-land').innerHTML='<span>🧭 Territorio '+eco.zonesDiscovered+'/'+eco.zonesTotal+' zonas descubiertas</span><span>🌲 Bosques '+Math.round(eco.knownStocks.wood)+' · ⛏ Piedra '+Math.round(eco.knownStocks.stone)+' · 💧 Fuentes '+Math.round(eco.knownStocks.water)+'</span>';
 $(id+'-frontier').textContent='🧭 Frontera expandible · '+frontier.discoveredSectors+' sectores nuevos · Rumbo '+({inland:'interior',north:'norte',south:'sur'}[frontier.direction]||'interior')+' · Progreso de expedición '+frontier.progress+'/'+frontier.nextDiscoveryCost+' · '+capacity.remainingSites+' espacios de obra disponibles';
 $(id+'-society').innerHTML='<span>🏛 '+(soc.system==='council'?'Consejo ciudadano':'Gobierno IA')+'</span><span>Confianza '+soc.averageTrust+'% · Inconformidad '+soc.unrest+'% · Protestando '+soc.protesters+'</span>';
 $(id+'-decision').textContent=c.lastDecision?(c.lastDecision.reason+(c.lastDecision.objective?' · Objetivo: '+c.lastDecision.objective:'')+(c.lastDecision.message?' · Mensaje: '+c.lastDecision.message:'')):'La comunidad todavía no ha recibido decisiones.';
 $(id+'-source').textContent=c.lastDecision?.source==='api'?'MODELO REAL':c.lastDecision?.source==='manual'?'CONSULTA MANUAL':c.lastDecision?.source==='consejo'?'CONSEJO CIUDADANO':c.lastDecision?'REGLAS':'—';
 $(id+'-tags').innerHTML=c.lastDecision?`<span>${escapeHTML(describePriority[c.lastDecision.priority]||c.lastDecision.priority)}</span><span>${escapeHTML(describeStance[c.lastDecision.stance]||c.lastDecision.stance)}</span><span>Construir: ${escapeHTML(c.lastDecision.build)}</span>${c.lastDecision.requestFood||c.lastDecision.requestWater?'<span>🆘 Solicita '+(c.lastDecision.requestFood||0)+' comida · '+(c.lastDecision.requestWater||0)+' agua</span>':''}${c.lastDecision.donateFood||c.lastDecision.donateWater?'<span>🤝 Dona '+(c.lastDecision.donateFood||0)+' comida · '+(c.lastDecision.donateWater||0)+' agua</span>':''}`:'';
}
function drawChart(){const cv=$('population-chart'),ctx=cv.getContext('2d'),w=cv.width,h=cv.height;ctx.clearRect(0,0,w,h);ctx.strokeStyle='#2d4750';ctx.lineWidth=1;for(let i=1;i<5;i++){let y=15+i*29;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
 const max=Math.max(12,...state.civilizations.flatMap(c=>c.history.map(x=>x.population)));for(const [i,c] of state.civilizations.entries()){const seq=[{day:0,population:10},...c.history];ctx.strokeStyle=i===0?'#42d4b4':'#afa0ff';ctx.lineWidth=2.8;ctx.beginPath();seq.forEach((a,j)=>{let x=6+((a.day)/(Math.max(10,state.day)))*(w-13),y=(h-12)-(a.population/max)*(h-23);if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)});ctx.stroke();}}
let selectedWeekly=null,lastAvailableWeek=null;
function currentWeekChoice(){
 const weeks=availableWeeks(state);
 if(selectedWeekly===null||selectedWeekly===lastAvailableWeek||!weeks.includes(selectedWeekly))selectedWeekly=weeks[0];
 lastAvailableWeek=weeks[0];
 return selectedWeekly;
}
function renderWeekly(){
 const options=availableWeeks(state),choice=currentWeekChoice(),select=$('weekly-week');
 if(select.options.length!==options.length||!options.every((w,i)=>Number(select.options[i]?.value)===w)){
  select.replaceChildren();
  for(const week of options){
   const period=weekBounds(week),entry=document.createElement('option');
   entry.value=String(week);entry.textContent='Semana '+week+' · días '+period.start+'–'+period.end;
   select.appendChild(entry);
  }
 }
 select.value=String(choice);
 for(const id of ['openai','gemini']){
  const r=buildWeeklyReport(state,id,choice);
  const archived=!!state.weeklyArchives?.[id]?.[choice];
  const s=r.asOfSnapshot,coverage=r.coverage;
  const status=[
   archived?'Semana cerrada · fotografía histórica archivada':r.period.complete?'Período cerrado · solo datos históricos disponibles':'Semana en curso · informe actualizado',
   coverage.daysWithHistory+'/'+coverage.completedDays+' días completos con registros',
   s?'Población '+s.population+' · '+s.buildings.filter(b=>b.progress<100).length+' obras pendientes':'Sin fotografía histórica completa'
  ];
  $('weekly-'+id+'-status').textContent=status.join(' · ');
  const detail=$('weekly-'+id+'-text');
  // Render full text only when expanded; keeps the dashboard responsive.
  if(detail.parentElement.open)detail.textContent=weeklyMarkdown(r);
 }
}
function downloadWeekly(filename,body,type){
 const blob=new Blob([body],{type});const uri=URL.createObjectURL(blob);
 const link=document.createElement('a');link.href=uri;link.download=filename;
 document.body.appendChild(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(uri),1500);
}
$('weekly-week').addEventListener('change',v=>{
 selectedWeekly=Number(v.target.value);renderWeekly();
});
for(const detail of document.querySelectorAll('.weekly-full')){
 detail.addEventListener('toggle',()=>{if(detail.open)renderWeekly();});
}
for(const button of document.querySelectorAll('[data-weekly]')){
 button.addEventListener('click',async()=>{
  const id=button.dataset.faction,week=currentWeekChoice();
  const r=buildWeeklyReport(state,id,week),md=weeklyMarkdown(r);
  const basename='civitas-'+id+'-semana-'+String(week).padStart(2,'0');
  try{
   if(button.dataset.weekly==='copy'){
    await navigator.clipboard.writeText(md);
    toast('Informe de '+r.name+' copiado; compartilo solo con su gobernante.');
   }else if(button.dataset.weekly==='md'){
    downloadWeekly(basename+'.md',md,'text/markdown;charset=utf-8');
    toast('Informe semanal descargado.');
   }else{
    downloadWeekly(basename+'.json',JSON.stringify(r,null,2),'application/json;charset=utf-8');
    toast('Datos semanales descargados en JSON.');
   }
  }catch(e){toast('No se pudo copiar o descargar: '+e.message);}
 });
}

const developerTypeNames={limitation:'Limitación',bug:'Posible fallo',improvement:'Mejora',question:'Consulta'};
const developerStatusNames={pending:'Nueva',reviewing:'En revisión',considering:'Para estudiar',implemented:'Implementada',declined:'Descartada'};
function renderDeveloperMailbox(){
 const all=ensureMailbox(state),stats=mailboxSummary(state);
 $('developer-count').textContent=stats.total+' propuesta'+(stats.total===1?'':'s')+' · '+stats.pending+' nueva'+(stats.pending===1?'':'s');
 const origin=$('developer-filter-origin').value,status=$('developer-filter-status').value;
 const selected=all.filter(note=>(origin==='all'||origin===note.from)&&(status==='all'||status===(note.status||'pending')));
 $('developer-filter-count').textContent=selected.length+' resultado'+(selected.length===1?'':'s');
 const host=$('developer-items');host.replaceChildren();
 if(!selected.length){
  const p=document.createElement('p');p.className='developer-empty';
  p.textContent=all.length?'No hay propuestas que coincidan con los filtros.':'Todavía no hay propuestas. Aparecerán cuando un gobierno decida enviar una.';
  host.appendChild(p);return;
 }
 for(const entry of selected.slice(-100).reverse()){
  const item=document.createElement('article');item.className='developer-item '+(entry.from==='openai'?'developer-openai':'developer-gemini');
  const header=document.createElement('div');header.className='developer-item-header';
  const left=document.createElement('div'),originLabel=document.createElement('strong'),meta=document.createElement('span');
  originLabel.textContent=entry.fromName||entry.from;
  meta.textContent=' · Día '+entry.day+' · '+String(entry.hour??0).padStart(2,'0')+':00 · '+(developerTypeNames[entry.type]||entry.type);
  left.append(originLabel,meta);
  const statusLabel=document.createElement('span');statusLabel.className='developer-status';
  statusLabel.textContent=developerStatusNames[entry.status]||'Nueva';
  header.append(left,statusLabel);item.appendChild(header);
  const title=document.createElement('h3');title.textContent=entry.title;item.appendChild(title);
  const detail=document.createElement('p');detail.className='developer-detail';detail.textContent=entry.detail;item.appendChild(detail);
  if(entry.proposal){
   const proposal=document.createElement('div');proposal.className='developer-proposal';
   const caption=document.createElement('strong');caption.textContent='Propuesta de la IA';
   const text=document.createElement('p');text.textContent=entry.proposal;proposal.append(caption,text);item.appendChild(proposal);
  }
  const review=document.createElement('details');review.className='developer-review';
  const toggle=document.createElement('summary');toggle.textContent='Revisar propuesta y responder';review.appendChild(toggle);
  const row=document.createElement('div');row.className='developer-review-controls';
  const label=document.createElement('label');label.textContent='Estado de revisión';
  const choose=document.createElement('select');choose.setAttribute('aria-label','Estado de la propuesta '+entry.title);
  for(const option of NOTE_STATUS){
   const o=document.createElement('option');o.value=option;o.textContent=developerStatusNames[option];choose.appendChild(o);
  }
  choose.value=entry.status||'pending';label.appendChild(choose);row.appendChild(label);
  const response=document.createElement('label');response.textContent='Respuesta privada para '+(entry.fromName||entry.from);
  const textarea=document.createElement('textarea');textarea.maxLength=NOTE_LIMITS.reply;textarea.rows=3;
  textarea.value=entry.reply||'';textarea.placeholder='Opcional. Se incluirá en la próxima consulta de esta IA, no se enviará al otro pueblo.';
  response.appendChild(textarea);row.appendChild(response);
  const saveReview=document.createElement('button');saveReview.type='button';saveReview.className='developer-review-save';
  saveReview.textContent='Guardar revisión';saveReview.addEventListener('click',()=>{
   try{
    reviewDeveloperNote(state,entry.id,choose.value,textarea.value);
    render();toast('Revisión guardada. La verá '+(entry.fromName||entry.from)+' en su próxima consulta.');
   }catch(e){toast(e.message);}
  });row.appendChild(saveReview);review.appendChild(row);item.appendChild(review);host.appendChild(item);
 }
 if(selected.length>100){
  const notice=document.createElement('p');notice.className='developer-empty';
  notice.textContent='Mostrando las últimas 100 propuestas. Exportá el JSON para consultar todo el historial.';
  host.appendChild(notice);
 }
}
$('developer-filter-origin').addEventListener('change',renderDeveloperMailbox);
$('developer-filter-status').addEventListener('change',renderDeveloperMailbox);
$('developer-export-json').addEventListener('click',()=>{
 const all=ensureMailbox(state);
 downloadWeekly('civitas-buzon-desarrollador.json',JSON.stringify({schema:'civitas-developer-inbox-v1',entries:all},null,2),'application/json;charset=utf-8');
 toast('Se exportaron '+all.length+' propuestas con su revisión.');
});
$('developer-export-md').addEventListener('click',()=>{
 const all=ensureMailbox(state);
 const output=['# CIVITAS LAB — Buzón del desarrollador','','Propuestas hechas voluntariamente por los gobiernos de IA. No son funcionalidades implementadas.',''];
 for(const note of all){
  output.push('## '+note.id+' — '+note.title,
   '- Autor: '+(note.fromName||note.from)+' · Día '+note.day+' '+String(note.hour??0).padStart(2,'0')+':00',
   '- Tipo: '+(developerTypeNames[note.type]||note.type),
   '- Estado: '+(developerStatusNames[note.status]||'Nueva'),'',
   '**Situación observada**',note.detail,'','**Mejora propuesta**',note.proposal||'No indicó propuesta concreta.','',
   '**Respuesta del desarrollador**',note.reply||'Sin respuesta.','');
 }
 downloadWeekly('civitas-buzon-desarrollador.md',output.join('\n'),'text/markdown;charset=utf-8');
 toast('Informe del buzón descargado.');
});


function renderGovernorNames(){
 const a=governorName(state,'openai'),b=governorName(state,'gemini');
 for(const element of document.querySelectorAll('[data-governor]')){
  const name=governorName(state,element.dataset.governor);
  element.textContent=(element.dataset.prefix||'')+name+(element.dataset.suffix||'');
 }
 for(const id of GOVERNOR_IDS){
  const link=$('manual-link-'+id),url=modelChatUrl(governorName(state,id));
  if(link){link.hidden=!url;if(url){link.href=url;link.textContent='Abrir '+governorName(state,id)+' ↗';}}
 }
 $('contact-dialogue-title').textContent='Mensajes entre '+a+' y '+b;
 document.title='Civitas Lab · '+a+' vs '+b;
}
function openGovernorDialog(){
 pause();
 $('governor-name-openai').value=governorName(state,'openai');
 $('governor-name-gemini').value=governorName(state,'gemini');
 $('governor-name-error').hidden=true;
 $('governor-name-error').textContent='';
 $('governor-dialog').showModal();
}
$('configure-governors').addEventListener('click',openGovernorDialog);
for(const id of ['governor-cancel','governor-dismiss']){
 $(id).addEventListener('click',()=>$('governor-dialog').close());
}
$('governor-save').addEventListener('click',()=>{
 try{
  renameGovernors(state,{openai:$('governor-name-openai').value,gemini:$('governor-name-gemini').value});
  render();$('governor-dialog').close();
  toast('Nombres guardados en la partida. Podés utilizar cualquier IA en modo manual.');
 }catch(error){$('governor-name-error').textContent=error.message;$('governor-name-error').hidden=false;}
});

function render(){
 renderGovernorNames();
 // Si se carga una partida antigua justo al cerrar un múltiplo de 7 días, archivarla antes del siguiente turno.
 if(state.day>=7&&state.day%7===0&&Number(state.hour||0)===0)archiveCompletedWeek(state);
 $('day-number').textContent=state.mode==='manual'?state.day+1:state.day;
 $('day-hour').textContent=state.mode==='manual'?(String(state.hour||0).padStart(2,'0')+':00'):(state.hour?String(state.hour).padStart(2,'0')+':00':'');
 const crossing=bridgeSummary(state),connected=hasContact(state);
 $('contact-day-text').textContent=connected?'Puente construido':crossing.status==='building'?'En construcción':'Requiere decisión de una IA';
 $('bridge-counter').textContent=connected?'Puente construido · contacto habilitado':crossing.status==='building'?'Puente en construcción · '+crossing.percent+'%':'Contacto pendiente de una construcción';
 $('contact-state').textContent=connected?'CONTACTO HABILITADO':crossing.status==='building'?'EN CONSTRUCCIÓN':'SIN CONTACTO';
 $('contact-description').textContent=connected?'Ya pueden hablar o mantener silencio. Solo se registrarán mensajes enviados realmente por los gobiernos.':crossing.status==='building'?'La construcción está en marcha; todavía no se revelan datos del otro gobierno.':'Una IA puede ordenar construir el puente usando materiales y trabajadores reales.';
 $('contact-progress-fill').style.width=crossing.percent+'%';
 $('contact-progress').setAttribute('aria-valuenow',String(crossing.percent));
 $('contact-progress-label').textContent=(connected?'Puente terminado':crossing.status==='building'?'Construcción en curso':'Puente no iniciado')+' · '+crossing.percent+'%';
 $('contact-contributors').textContent=crossing.status==='idle'?'Materiales para iniciar: 8 madera · 3 piedra':'Civilizaciones participantes: '+(ensureBridge(state).contributors.map(id=>governorName(state,id)).join(' y ')||'—');
 const conversation=dialogueSummary(state);
 $('contact-messages').replaceChildren();
 if(!conversation.length){
  const p=document.createElement('p');p.textContent=connected?'Las IA todavía no enviaron mensajes. Consultalas para decidir cómo iniciar el diálogo.':'Los mensajes aparecerán aquí únicamente después del contacto físico.';
  $('contact-messages').appendChild(p);
 }else for(const msg of conversation){
  const item=document.createElement('article');item.className='contact-message '+(msg.from==='openai'?'contact-chatgpt':'contact-gemini');
  const meta=document.createElement('div');meta.className='contact-message-meta';meta.textContent=msg.fromName+' · Día '+msg.day;
  const body=document.createElement('p');body.textContent=msg.text;item.append(meta,body);$('contact-messages').appendChild(item);
 }
 $('contact-badge').textContent=connected?'CONTACTO HABILITADO':'SIN CONTACTO';
 $('world-phase').textContent=connected?'FASE 2 · ENCUENTRO ENTRE CIVILIZACIONES':'FASE 1 · DESARROLLO AISLADO';
 $('weather').textContent='☀ Clima: '+state.weather;
 const activeJobs=state.civilizations.map(c=>{
  const facts=sceneFacts(c),roles=facts.assignments,abs=facts.inactive;
  const reserve=facts.resources,stockLine=[
   ['🌾','food'],['💧','water'],['🪵','wood'],['🪨','stone']
  ].map(([emoji,key])=>'<span class="hud-stock" title="'+escapeHTML(reserve[key].label)+
   '">'+emoji+' '+reserve[key].value.toLocaleString('es-PY')+'</span>').join('');
  const inactive=abs.protest+abs.refusal+abs.unable+abs.withoutTask+abs.children;
  return '<div class="hud-people"><strong class="'+(c.id==='openai'?'hud-openai':'hud-gemini')+'">'+
   escapeHTML(c.name)+'</strong>'+
   '<span class="hud-detail">Asignados: 🌾 '+(roles.farmer||0)+' · 💧 '+(roles.water||0)+' · ⛏ '+(roles.stone||0)+
   ' · 🪓 '+(roles.wood||0)+' · 🛠 '+(roles.builder||0)+' · 🧭 '+(roles.explorer||0)+' · 🐾 '+(roles.animal||0)+'</span>'+
   '<div class="hud-resources">'+stockLine+'</div>'+
   '<span class="hud-muted">Obras '+facts.projects+' · Sin labor productiva '+inactive+
   (abs.protest?' · Protesta '+abs.protest:'')+
   (abs.refusal?' · Rechazo '+abs.refusal:'')+'</span></div>';
 }).join('');
 $('scene-observer').innerHTML=activeJobs;
 $('mode-badge').textContent=state.mode==='api'?'MODELOS REALES · API':state.mode==='manual'?'CONSULTA MANUAL · SIN API':'DEMOSTRACIÓN · REGLAS';
 $('manual-panel').hidden=state.mode!=='manual';
 $('manual-mode-btn').textContent=state.mode==='manual'?'⌨ Turnos manuales activos':'⌨ Modo por turnos';
 $('step-btn').textContent=state.mode==='manual'?'Decidir día siguiente':'+1 día';
 if(state.mode==='manual')renderManualProgress();
 $('play-btn').innerHTML=playing?'Ⅱ <span>Pausar</span>':'▶ <span>Iniciar</span>';
 for(const c of state.civilizations)card(c);
 $('event-count').textContent=state.events.length+' eventos recientes';
 const nameOf={openai:governorName(state,'openai'),gemini:governorName(state,'gemini'),world:'Mundo'};
 $('events').innerHTML=state.events.slice(0,90).map(e=>`<div class="event ${e.who==='openai'?'green':e.who==='gemini'?'violet':e.type==='danger'?'danger':''}"><span class="eventday">DÍA ${e.day}${e.hour!==undefined?' · '+String(e.hour).padStart(2,'0')+'H':''}</span><div><strong>${escapeHTML(nameOf[e.who]||e.who)}</strong><p>${escapeHTML(e.text)}</p></div></div>`).join('');
 drawChart();renderWeekly();renderDeveloperMailbox();view?.sync(state);save();
}
async function apiDecision(id){const response=await fetch('/.netlify/functions/decide',{method:'POST',headers:{'Content-Type':'application/json','X-Sim-Pin':accessPin},body:JSON.stringify({civilization:id,state:summaryForAI(state,id)})});const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'La API no respondió correctamente');if(!data.decision)throw Error('La IA devolvió una respuesta incompleta');return data.decision;}
async function step(){if(busy)return;busy=true;$('step-btn').disabled=true;
 try{if(state.civilizations.every(c=>c.people.length===0)){pause();toast('Ambas comunidades desaparecieron. Exportá la partida o reiniciala.');return}
  if(state.mode==='manual'){pause();openManualPanel();return;}
  let decisions={};if(state.mode==='api'){
    const living=state.civilizations.filter(c=>c.people.length>0&&societySummary(c).system==='ai');
    // Fairness: both governments see the same pre-turn world snapshot, no mid-turn information leaks.
    const results=await Promise.all(living.map(c=>apiDecision(c.id)));
    living.forEach((c,i)=>decisions[c.id]=results[i]);
  }
  const before=captureTurn(state);
  advanceDay(state,decisions,state.mode==='api'?'api':'reglas');
  completeTurn(state,before,state.mode);archiveCompletedWeek(state);render();
 }catch(e){pause();toast('Simulación pausada: '+e.message);console.error(e)}finally{busy=false;$('step-btn').disabled=false}}
function pause(){playing=false;if(timer)clearTimeout(timer);timer=null;$('play-btn').innerHTML='▶ <span>Iniciar</span>'}
async function loop(){if(!playing)return;await step();if(playing)timer=setTimeout(loop,state.mode==='api'?Math.max(6500,Number($('speed').value)):Number($('speed').value))}
function play(){if(state.mode==='manual'){pause();openManualPanel();return;}if(playing){pause();return}playing=true;$('play-btn').innerHTML='Ⅱ <span>Pausar</span>';loop()}
$('play-btn').addEventListener('click',play);$('step-btn').addEventListener('click',step);
$('speed').addEventListener('change',()=>{if(playing){pause();play()}});
$('reset-btn').addEventListener('click',()=>{if(!confirm('¿Reiniciar el experimento? La partida anterior se perderá si no la exportás.'))return;pause();saveBlocked=false;const names={openai:governorName(state,'openai'),gemini:governorName(state,'gemini')};state=createWorld();renameGovernors(state,names);render();toast('Nuevo mundo creado con las mismas reglas iniciales y nombres.');});
$('export-btn').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`civitas-dia-${state.day}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)});
$('recovery-btn').addEventListener('click',()=>{const raw=localStorage.getItem(RECOVERY_KEY);if(!raw){toast('No se encontró la copia anterior.');return;}const blob=new Blob([raw],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='civitas-respaldo-anterior.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)});
$('import-input').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>10_000_000)throw Error('El archivo supera el límite de 10 MB.');const incoming=JSON.parse(await file.text());if(!isValidSaveState(incoming))throw Error('La partida no supera la validación. El archivo puede estar incompleto, dañado o ser incompatible con esta versión.');pause();saveBlocked=false;state=incoming;save();render();toast('Partida restaurada.')}catch(err){toast(err.message)}finally{e.target.value=''}});
$('mode-btn').addEventListener('click',()=>{$('access-pin').value=accessPin;$('ai-dialog').showModal()});
$('demo-mode').addEventListener('click',()=>{pause();state.mode='demo';render();$('ai-dialog').close();toast('Modo demostración activado: decisiones por reglas, no IA.');});
$('real-mode').addEventListener('click',()=>{if(modelChatUrl(governorName(state,'openai'))!=='https://chatgpt.com/'||modelChatUrl(governorName(state,'gemini'))!=='https://gemini.google.com/'){toast('El modo API solo controla OpenAI y Gemini. Para comparar otras IA, usá el modo por turnos.');return;}const pin=$('access-pin').value.trim();if(!pin){toast('El PIN de acceso es necesario para conectar las API.');return}accessPin=pin;sessionStorage.setItem('civitas-access-pin',pin);pause();state.mode='api';render();$('ai-dialog').close();toast('Modo API preparado. Se verificará la conexión al avanzar un día.');});

/* La consulta manual NO llama al backend. No se adelanta ningún día hasta recibir todas las decisiones. */
const manualIDs=['openai','gemini'];
const fieldOpts=[['priority','Prioridad'],['build','Construcción'],['stance','Relación exterior'],['civicPolicy','Política social']];
const numOpts=[['requestFood','Pedir alimentos'],['requestWater','Pedir agua'],['donateFood','Donar alimentos'],['donateWater','Donar agua'],['offerFood','Ofrecer alimentos'],['offerWood','Ofrecer madera']];
function updateMessageCount(id){
 const field=$('manual-message-'+id),counter=$('manual-message-count-'+id);
 const n=field.value.length;counter.textContent=n+' / '+MESSAGE_LIMIT;
 counter.classList.toggle('message-limit-near',n>=MESSAGE_LIMIT*.9);
 counter.classList.toggle('message-limit-over',n>MESSAGE_LIMIT);
}
function createManualFields(){
 for(const id of manualIDs){
  $('manual-message-'+id).addEventListener('input',()=>updateMessageCount(id));
  updateMessageCount(id);
  const parent=$('manual-fields-'+id);
  for(const [key,label] of fieldOpts){
   const root=document.createElement('div'),lab=document.createElement('label'),sel=document.createElement('select');
   lab.textContent=label;lab.htmlFor='manual-'+id+'-'+key;sel.id=lab.htmlFor;
   const blank=document.createElement('option');blank.value='';blank.textContent='Elegí...';sel.appendChild(blank);
   for(const item of OPTIONS[key]){const option=document.createElement('option');option.value=item;option.textContent=LABELS[key]?.[item]||item;sel.appendChild(option);}
   root.append(lab,sel);parent.appendChild(root);
  }
  for(const [key,label] of numOpts){
   const root=document.createElement('div'),lab=document.createElement('label'),num=document.createElement('input');
   lab.textContent=label;lab.htmlFor='manual-'+id+'-'+key;
   num.id=lab.htmlFor;num.type='number';num.min='0';num.max='25';num.step='1';num.value='0';
   root.append(lab,num);parent.appendChild(root);
  }
  const check=document.createElement('div'),input=document.createElement('input'),lab=document.createElement('label');
  check.className='manual-checkbox';input.type='checkbox';input.checked=true;input.id='manual-'+id+'-acceptAid';
  lab.textContent='Aceptar ayuda';lab.htmlFor=input.id;check.append(input,lab);parent.appendChild(check);
  $('manual-copy-'+id).addEventListener('click',async()=>{
   try{await navigator.clipboard.writeText(buildManualPrompt(state,id));toast('Situación de '+governorName(state,id)+' copiada.');}
   catch(err){toast('No se pudo copiar automáticamente. Comprobá permisos del portapapeles.');}
  });
  const shortcuts={construct:ACTION_EXAMPLES[0],survey:ACTION_EXAMPLES[1],harvest:ACTION_EXAMPLES[2],ration:ACTION_EXAMPLES[3],bridge:{type:'bridge'},work_on:{type:'work_on'}};
  for(const [type,sample] of Object.entries(shortcuts)){
   $(type==='work_on'?'action-work-on-'+id:'action-'+type+'-'+id).addEventListener('click',()=>{
    try{
     const current=$('manual-actions-'+id).value.trim();
     const actions=current?JSON.parse(current):[];
     if(!Array.isArray(actions))throw Error('Las acciones deben ser una lista.');
     const selected=type==='survey'?{type:'survey',direction:$('survey-direction-'+id).value}:type==='work_on'?{type:'work_on',buildingId:Number($('work-project-'+id).value)}:sample;
     if(type==='work_on'&&!$('work-project-'+id).value)throw Error('Primero elegí una obra pendiente.');
     const updated=validateActions([...actions,selected]);
     $('manual-actions-'+id).value=JSON.stringify(updated,null,2);
     toast('Orden '+type+' agregada. Podés editar sus datos antes de guardarla.');
    }catch(e){toast(e.message)}
   });
  }
  $('action-animal-'+id).addEventListener('click',()=>{
   try{
    const animalId=$('animal-target-'+id).value;
    if(!animalId)throw Error('Primero seleccioná un animal descubierto.');
    const verb=$('animal-verb-'+id).value;
    const field=$('manual-actions-'+id),actions=field.value.trim()?JSON.parse(field.value):[];
    const valid=validateActions([...actions,{type:'animal',animalId,verb}]);
    field.value=JSON.stringify(valid,null,2);
    toast('Se agregó la interacción con el animal. La IA puede aceptarla, cambiarla o descartarla.');
   }catch(e){toast(e.message)}
  });
  $('manual-import-'+id).addEventListener('click',()=>{
   try{const d=parseManualJSON($('manual-raw-'+id).value);fillManualFields(id,d);toast('Respuesta interpretada. Revisá los campos y guardá la decisión.');}
   catch(e){toast(e.message);}
  });
  $('manual-save-'+id).addEventListener('click',()=>{
   try{
    if(!manualNeeded(state).includes(id))throw Error('Ese gobierno no necesita decisión en este turno.');
    const d=readManualFields(id);
    const pending=pendingManual(state);pending.decisions[id]=d;
    render();toast('Decisión de '+governorName(state,id)+' registrada para el día '+pending.day+'.');
   }catch(e){toast(e.message);}
  });
  $('manual-continue-'+id).addEventListener('click',()=>{
   try{const d=continuation(state,id);pendingManual(state).decisions[id]=d;fillManualFields(id,d);render();toast('Se mantendrá la estrategia anterior durante seis horas más.');}
   catch(e){toast(e.message)}
  });
  $('manual-clear-'+id).addEventListener('click',()=>{
   delete pendingManual(state).decisions[id];render();
  });
 }
}

function developerNoteFromFields(id){
 const type=$('manual-dev-type-'+id).value;
 const title=$('manual-dev-title-'+id).value.trim();
 const detail=$('manual-dev-detail-'+id).value.trim();
 const proposal=$('manual-dev-proposal-'+id).value.trim();
 if(!type&&!title&&!detail&&!proposal)return null;
 if(!type)throw Error('Seleccioná la categoría de la nota al desarrollador o borrá sus campos.');
 return {type,title,detail,proposal};
}
function fillDeveloperNote(id,note){
 $('manual-dev-type-'+id).value=note?.type||'';
 $('manual-dev-title-'+id).value=note?.title||'';
 $('manual-dev-detail-'+id).value=note?.detail||'';
 $('manual-dev-proposal-'+id).value=note?.proposal||'';
 $('manual-dev-details-'+id).open=!!note;
}

function fillManualFields(id,d){
 for(const [key] of fieldOpts)$('manual-'+id+'-'+key).value=d[key]||'none';
 for(const [key] of numOpts)$('manual-'+id+'-'+key).value=d[key]??0;
 $('manual-'+id+'-acceptAid').checked=d.acceptAid!==false;
 $('manual-actions-'+id).value=d.actions?.length?JSON.stringify(d.actions,null,2):'';
 $('manual-labor-'+id).value=d.laborPlan===undefined?'':JSON.stringify(d.laborPlan,null,2);
 $('manual-rest-'+id).value=d.restPlan===undefined?'':JSON.stringify(d.restPlan);
 $('manual-reason-'+id).value=d.reason||'';
 $('manual-message-'+id).value=d.message||'';
 updateMessageCount(id);
 fillDeveloperNote(id,d.developerNote);
 $('manual-objective-'+id).value=d.objective||'';
}
function readManualFields(id){
 let actions=[];
 const actionText=$('manual-actions-'+id).value.trim();
 if(actionText){
  try{actions=JSON.parse(actionText)}catch{throw Error('Las órdenes físicas deben ser una lista JSON válida.')}
 }
 actions=validateActions(actions);
 const laborText=$('manual-labor-'+id).value.trim();
 let laborPlan;
 if(laborText){
  try{laborPlan=JSON.parse(laborText)}catch{throw Error('laborPlan debe ser un objeto JSON válido con seis oficios.');}
 }
 const obj={actions,reason:$('manual-reason-'+id).value.trim(),message:$('manual-message-'+id).value.trim(),objective:$('manual-objective-'+id).value.trim(),developerNote:developerNoteFromFields(id),
 acceptAid:$('manual-'+id+'-acceptAid').checked};
 if(laborText)obj.laborPlan=laborPlan;
 const restText=$('manual-rest-'+id).value.trim();
 if(restText){let restPlan;try{restPlan=JSON.parse(restText)}catch{throw Error('restPlan debe ser un entero o null.');}obj.restPlan=restPlan;}
 for(const [key] of fieldOpts)obj[key]=$('manual-'+id+'-'+key).value;
 for(const [key] of numOpts)obj[key]=Number($('manual-'+id+'-'+key).value);
 return validateManualDecision(obj);
}
function renderManualProgress(){
 const pending=pendingManual(state),needed=manualNeeded(state);
 for(const id of manualIDs){
  const c=state.civilizations.find(x=>x.id===id);
  const selectProject=$('work-project-'+id),previousProject=selectProject.value;
  const ongoingProjects=projectPortfolio(c).active;
  selectProject.replaceChildren();
  const placeholder=document.createElement('option');placeholder.value='';
  placeholder.textContent=ongoingProjects.length?'Seleccioná obra pendiente':'Sin obras pendientes';
  selectProject.appendChild(placeholder);
  for(const item of ongoingProjects){
   const option=document.createElement('option');option.value=String(item.id);
   option.textContent=item.name+' #'+item.id+' · '+item.progress+'%';selectProject.appendChild(option);
  }
  if(ongoingProjects.some(x=>String(x.id)===previousProject))selectProject.value=previousProject;
  $('action-work-on-'+id).disabled=!ongoingProjects.length;
  const select=$('animal-target-'+id),previous=select.value;
  const animals=animalSummary(c,state.seed).individuals;
  select.replaceChildren();
  const blank=document.createElement('option');blank.value='';blank.textContent='Seleccionar animal';select.appendChild(blank);
  for(const a of animals){
   const opt=document.createElement('option');opt.value=a.id;
   opt.textContent=(SPECIES[a.species]?.label||a.species)+' · '+a.zone+' · '+(a.status==='wild'?'salvaje':a.status);
   select.appendChild(opt);
  }
  if(animals.some(a=>a.id===previous))select.value=previous;
 }
 $('manual-day').textContent='DÍA '+pending.day+' · '+String(pending.hour).padStart(2,'0')+':00–'+String(pending.hour+6).padStart(2,'0')+':00';
 let ready=0;
 for(const id of manualIDs){
  const c=state.civilizations.find(v=>v.id===id);
  const requires=needed.includes(id),done=!!pending.decisions[id];
  if(requires&&done)ready++;
  const label=$('manual-status-'+id),panel=$('manual-card-'+id);
  label.textContent=requires?(done?'Lista ✓':'Pendiente'):c.people.length?'Consejo ciudadano':'Sin habitantes';
  label.classList.toggle('ready',done||!requires);panel.classList.toggle('council',!requires);
  $('manual-copy-'+id).disabled=!requires;
  $('manual-continue-'+id).disabled=!requires||!c.lastDecision;
  $('manual-save-'+id).disabled=!requires;
  $('manual-import-'+id).disabled=!requires;
  $('manual-clear-'+id).disabled=!done;
 }
 const complete=ready===needed.length;
 $('manual-progress').textContent=ready+'/'+needed.length+' decisiones listas';
 $('manual-ready-label').textContent=complete?'Todo listo para avanzar':('Esperando '+(needed.length-ready)+' decisión(es)');
 $('manual-execute').disabled=!complete||busy||state.civilizations.every(c=>!c.people.length);
}
function openManualPanel(){
 if(state.mode!=='manual')return;
 renderManualProgress();
 $('manual-panel').scrollIntoView({behavior:'smooth',block:'start'});
}
$('manual-mode-btn').addEventListener('click',()=>{
 pause();$('ai-dialog').close?.();state.mode='manual';pendingManual(state);render();openManualPanel();
 toast('Modo por turnos activado: no se realizarán llamadas a API.');
});
$('manual-execute').addEventListener('click',()=>{
 if(busy||state.mode!=='manual')return;
 const pending=pendingManual(state),needed=manualNeeded(state);
 if(!needed.every(id=>pending.decisions[id])){toast('Faltan decisiones.');return;}
 if(state.civilizations.every(c=>!c.people.length)){toast('No quedan habitantes. Reiniciá para continuar.');return;}
 busy=true;
 try{
  // Ambas órdenes se aplican simultáneamente desde la misma situación, sin revelar acciones privadas del otro.
  const before=captureTurn(state);
  advanceShift(state,{...pending.decisions},'manual');
  completeTurn(state,before,'manual');archiveCompletedWeek(state);
  state.manual={day:state.day+1,hour:Number(state.hour||0),decisions:{}};
  for(const id of manualIDs){$('manual-raw-'+id).value='';$('manual-reason-'+id).value='';$('manual-message-'+id).value='';updateMessageCount(id);fillDeveloperNote(id,null);$('manual-objective-'+id).value='';$('manual-actions-'+id).value='';$('manual-labor-'+id).value='';$('manual-rest-'+id).value='';
   for(const [key] of fieldOpts)$('manual-'+id+'-'+key).value='';
   for(const [key] of numOpts)$('manual-'+id+'-'+key).value='0';
  }
  render();toast('Turno de seis horas completado. Próximo horario: '+String(state.hour).padStart(2,'0')+':00.');
 }catch(e){toast('No se pudo ejecutar el turno: '+e.message);console.error(e)}
 finally{busy=false;renderManualProgress();}
});
createManualFields();

function inspectPerson({p,c}){$('person-name').textContent=p.name+' · '+c.name;const fields=[['Trabajo',{farmer:'Agricultura',water:'Recolecta agua',wood:'Tala de madera',stone:'Cantera',builder:'Construcción',explorer:'Exploración',child:'Menor de edad'}[p.role]||p.role],['Edad',Math.round(p.age)+' años'],['Salud',Math.round(p.health)+'%'],['Energía',Math.round(100-(p.fatigue||0))+'%'],['Fatiga',Math.round(p.fatigue||0)+'%'],['Variación de fatiga',Number.isFinite(p.lastFatigueChange)?(p.lastFatigueChange>0?'+':'')+p.lastFatigueChange+' puntos':'Sin turno registrado'],['Situación laboral',p.resting?'En descanso':'Activo'],['Hambre',Math.round(p.hunger)+' / 100'],['Sed',Math.round(p.thirst)+' / 100'],['Felicidad',Math.round(p.happiness)+'%'],['Confianza en gobierno',Math.round(p.trust??75)+'%'],['Acción ciudadana',p.civicAction==='protest'?'Protestando':p.civicAction==='refuse'?'Se niega a trabajar':'Trabajando'],['Último recuerdo',p.memories?.at(-1)||'Sin eventos destacados']];$('person-info').innerHTML=fields.map(([k,v])=>`<div><span>${escapeHTML(k)}</span>${escapeHTML(v)}</div>`).join('');$('person-dialog').showModal()}
function inspectAnimal({c,a}){
 const species=SPECIES[a.species];
 $('animal-name').textContent=(species?.label||a.species)+' · '+c.name;
 const fields=[['Salud',Math.round(a.health)+'%'],['Hambre',Math.round(a.hunger)+'%'],
  ['Sed',Math.round(a.thirst)+'%'],['Miedo',Math.round(a.fear)+'%'],['Confianza',Math.round(a.trust)+'%'],
  ['Condición',a.injured?'Herido':'Sin lesiones graves'],['Estado',a.status==='wild'?'Salvaje':a.status==='captive'?'Bajo cuidado':'Habituado'],
  ['Zona',a.zone],['Edad',Math.round(a.age)+' días'],['Conducta',a.state]];
 $('animal-description').innerHTML='<div class="animal-detail">'+fields.map(([k,v])=>'<div><span>'+escapeHTML(k)+'</span><strong>'+escapeHTML(v)+'</strong></div>').join('')+'</div>';
 $('animal-identity').textContent='ID para órdenes del gobierno: '+a.id;
 $('animal-dialog').showModal();
}
function inspectBuilding({c,b,index}){
 const def=BUILDINGS[b.kind],percentage=Math.min(100,Math.max(0,Math.round((b.progress||0)*100)));
 $('building-name').textContent=(def?.label||b.kind)+' #'+(index+1)+' · '+c.name;
 $('building-condition').textContent=percentage===100?'Edificio terminado y disponible para la comunidad.':
   'Obra en ejecución: necesita trabajadores asignados para avanzar.';
 $('building-progress-text').textContent=percentage+'%';
 $('building-progress-bar').style.width=percentage+'%';
 $('building-materials').textContent=def?.cost?'Costo inicial: '+Object.entries(def.cost).map(([k,v])=>v+' '+({wood:'madera',stone:'piedra'}[k]||k)).join(' · '):'Sin ficha de materiales';
 $('building-dialog').showModal();
}
try{view=initWorld($('scene'),inspectPerson,inspectBuilding,inspectAnimal);document.querySelector('.scene-loading')?.remove();
 for(const [id,side] of [['camera-west','openai'],['camera-east','gemini'],['camera-all','all']]){
  $(id).addEventListener('click',()=>view?.focusCivilization(side));
 }
 $('camera-zoom-in').addEventListener('click',()=>view?.zoomBy(1.24));
 $('camera-zoom-out').addEventListener('click',()=>view?.zoomBy(1/1.24));
 $('camera-worksites').addEventListener('click',()=>{
  const enabled=view?.toggleWorkLabels();
  $('camera-worksites').textContent=enabled?'Obras y tareas ✓':'Obras y tareas';
 });
 $('camera-routes').addEventListener('click',()=>{
  const enabled=view?.toggleRoutes(state);
  $('camera-routes').textContent=enabled?'Rutas asignadas ✓':'Rutas asignadas';
 });
 $('camera-frontier-west').addEventListener('click',()=>view?.focusFrontier('openai',state));
 $('camera-frontier-east').addEventListener('click',()=>view?.focusFrontier('gemini',state));
}catch(err){
 console.error(err);
 const loader=document.querySelector('.scene-loading');
 if(loader){
  loader.textContent='';
  loader.classList.add('scene-load-error');
  const info=document.createElement('div');
  info.textContent='La visualización 3D no pudo iniciarse: '+err.message;
  const reload=document.createElement('button');reload.type='button';
  reload.textContent='Reintentar vista 3D';reload.addEventListener('click',()=>window.location.reload());
  loader.append(info,reload);
 }
 toast('No fue posible cargar el escenario 3D: '+err.message);
}
render();
if(newVisitor)openGovernorDialog();
