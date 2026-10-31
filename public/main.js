import {createWorld,advanceDay,summaryForAI,FACTIONS,housing} from './engine.js';
import {initWorld} from './world.js';
import {environmentSummary} from './ecology.js';
import {societySummary} from './society.js';
const $=id=>document.getElementById(id);
// Visible only on Netlify's PR preview aliases; never in production.
const previewDeploy=/^deploy-preview-\d+--/.test(window.location.hostname);
if(previewDeploy)$('preview-alert').hidden=false;
const KEY='civitas-save-v2';
let state;try{state=JSON.parse(localStorage.getItem(KEY));if(!state||state.version!==2||!Array.isArray(state.civilizations))throw Error('incompatible');}catch{state=createWorld()}
let playing=false,busy=false,timer=null;let accessPin=sessionStorage.getItem('civitas-access-pin')||'';
let view;
const describePriority={farmer:'Agricultura',food:'Agricultura',water:'Agua',wood:'Madera',stone:'Piedra',build:'Construcción',builder:'Construcción',explorer:'Exploración'};
const describeStance={isolation:'Aislamiento',cooperate:'Cooperar',trade:'Comerciar',defend:'Defender',raid:'Incursionar'};
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),5500)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{toast('Almacenamiento lleno: exportá la partida para conservarla.')}}
function escapeHTML(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function card(c){
 const id=c.id,avg=c.people.length?Math.round(c.people.reduce((a,p)=>a+p.happiness,0)/c.people.length):0;
 $(id+'-pop').textContent=c.people.length;$(id+'-well').textContent=avg+'%';$(id+'-buildings').textContent=c.buildings.filter(b=>b.progress===1).length;
 const rs=[['🌾','Alimento','food'],['💧','Agua','water'],['🪵','Madera','wood'],['🪨','Piedra','stone']];
 $(id+'-resources').innerHTML=rs.map(([icon,label,key])=>`<div class="resource"><span>${icon} ${label}</span><strong>${Math.round(c.resources[key]||0)}</strong></div>`).join('');
 const eco=environmentSummary(c),soc=societySummary(c);
 $(id+'-land').innerHTML='<span>🧭 Territorio '+eco.zonesDiscovered+'/'+eco.zonesTotal+' zonas descubiertas</span><span>🌲 Bosques '+Math.round(eco.knownStocks.wood)+' · ⛏ Piedra '+Math.round(eco.knownStocks.stone)+' · 💧 Fuentes '+Math.round(eco.knownStocks.water)+'</span>';
 $(id+'-society').innerHTML='<span>🏛 '+(soc.system==='council'?'Consejo ciudadano':'Gobierno IA')+'</span><span>Confianza '+soc.averageTrust+'% · Inconformidad '+soc.unrest+'% · Protestando '+soc.protesters+'</span>';
 $(id+'-decision').textContent=c.lastDecision?(c.lastDecision.reason+(c.lastDecision.message?' · Mensaje: '+c.lastDecision.message:'')):'La comunidad todavía no ha recibido decisiones.';
 $(id+'-source').textContent=c.lastDecision?.source==='api'?'MODELO REAL':c.lastDecision?.source==='consejo'?'CONSEJO CIUDADANO':c.lastDecision?'REGLAS':'—';
 $(id+'-tags').innerHTML=c.lastDecision?`<span>${escapeHTML(describePriority[c.lastDecision.priority]||c.lastDecision.priority)}</span><span>${escapeHTML(describeStance[c.lastDecision.stance]||c.lastDecision.stance)}</span><span>Construir: ${escapeHTML(c.lastDecision.build)}</span>${c.lastDecision.requestFood||c.lastDecision.requestWater?'<span>🆘 Solicita '+(c.lastDecision.requestFood||0)+' comida · '+(c.lastDecision.requestWater||0)+' agua</span>':''}${c.lastDecision.donateFood||c.lastDecision.donateWater?'<span>🤝 Dona '+(c.lastDecision.donateFood||0)+' comida · '+(c.lastDecision.donateWater||0)+' agua</span>':''}`:'';
}
function drawChart(){const cv=$('population-chart'),ctx=cv.getContext('2d'),w=cv.width,h=cv.height;ctx.clearRect(0,0,w,h);ctx.strokeStyle='#2d4750';ctx.lineWidth=1;for(let i=1;i<5;i++){let y=15+i*29;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
 const max=Math.max(12,...state.civilizations.flatMap(c=>c.history.map(x=>x.population)));for(const [i,c] of state.civilizations.entries()){const seq=[{day:0,population:10},...c.history];ctx.strokeStyle=i===0?'#42d4b4':'#afa0ff';ctx.lineWidth=2.8;ctx.beginPath();seq.forEach((a,j)=>{let x=6+((a.day)/(Math.max(10,state.day)))*(w-13),y=(h-12)-(a.population/max)*(h-23);if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)});ctx.stroke();}}
function render(){
 $('day-number').textContent=state.day;$('contact-day-text').textContent=state.contactDay;
 const remaining=state.contactDay-state.day;const hasContact=remaining<=0;
 $('bridge-counter').textContent=hasContact?'Puente habilitado · contacto posible':`Puente disponible en ${remaining} día${remaining!==1?'s':''}`;
 $('contact-badge').textContent=hasContact?'CONTACTO HABILITADO':'SIN CONTACTO';
 $('world-phase').textContent=hasContact?'FASE 2 · ENCUENTRO ENTRE CIVILIZACIONES':'FASE 1 · DESARROLLO AISLADO';
 $('weather').textContent='☀ Clima: '+state.weather;
 $('mode-badge').textContent=state.mode==='api'?'MODELOS REALES · API':'DEMOSTRACIÓN · REGLAS';
 $('play-btn').innerHTML=playing?'Ⅱ <span>Pausar</span>':'▶ <span>Iniciar</span>';
 for(const c of state.civilizations)card(c);
 $('event-count').textContent=state.events.length+' eventos recientes';
 const nameOf={openai:'ChatGPT',gemini:'Gemini',world:'Mundo'};
 $('events').innerHTML=state.events.slice(0,90).map(e=>`<div class="event ${e.who==='openai'?'green':e.who==='gemini'?'violet':e.type==='danger'?'danger':''}"><span class="eventday">DÍA ${e.day}</span><div><strong>${escapeHTML(nameOf[e.who]||e.who)}</strong><p>${escapeHTML(e.text)}</p></div></div>`).join('');
 drawChart();view?.sync(state);save();
}
async function apiDecision(id){const response=await fetch('/.netlify/functions/decide',{method:'POST',headers:{'Content-Type':'application/json','X-Sim-Pin':accessPin},body:JSON.stringify({civilization:id,state:summaryForAI(state,id)})});const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'La API no respondió correctamente');if(!data.decision)throw Error('La IA devolvió una respuesta incompleta');return data.decision;}
async function step(){if(busy)return;busy=true;$('step-btn').disabled=true;
 try{if(state.civilizations.every(c=>c.people.length===0)){pause();toast('Ambas comunidades desaparecieron. Exportá la partida o reiniciala.');return}
  let decisions={};if(state.mode==='api'){
    const living=state.civilizations.filter(c=>c.people.length>0&&societySummary(c).system==='ai');
    // Fairness: both governments see the same pre-turn world snapshot, no mid-turn information leaks.
    const results=await Promise.all(living.map(c=>apiDecision(c.id)));
    living.forEach((c,i)=>decisions[c.id]=results[i]);
  }
  advanceDay(state,decisions,state.mode==='api'?'api':'reglas');render();
 }catch(e){pause();toast('Simulación pausada: '+e.message);console.error(e)}finally{busy=false;$('step-btn').disabled=false}}
function pause(){playing=false;if(timer)clearTimeout(timer);timer=null;$('play-btn').innerHTML='▶ <span>Iniciar</span>'}
async function loop(){if(!playing)return;await step();if(playing)timer=setTimeout(loop,state.mode==='api'?Math.max(6500,Number($('speed').value)):Number($('speed').value))}
function play(){if(playing){pause();return}playing=true;$('play-btn').innerHTML='Ⅱ <span>Pausar</span>';loop()}
$('play-btn').addEventListener('click',play);$('step-btn').addEventListener('click',step);
$('speed').addEventListener('change',()=>{if(playing){pause();play()}});
$('reset-btn').addEventListener('click',()=>{if(!confirm('¿Reiniciar el experimento? La partida anterior se perderá si no la exportás.'))return;pause();state=createWorld();render();toast('Nuevo mundo creado con las mismas reglas iniciales.');});
$('export-btn').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`civitas-dia-${state.day}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)});
$('import-input').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{const incoming=JSON.parse(await file.text());if(incoming.version!==2||!Array.isArray(incoming.civilizations)||incoming.civilizations.length!==2||!Array.isArray(incoming.events))throw Error('Archivo de partida incompatible');pause();state=incoming;render();toast('Partida restaurada.')}catch(err){toast(err.message)}finally{e.target.value=''}});
$('mode-btn').addEventListener('click',()=>{$('access-pin').value=accessPin;$('ai-dialog').showModal()});
$('demo-mode').addEventListener('click',()=>{pause();state.mode='demo';render();$('ai-dialog').close();toast('Modo demostración activado: decisiones por reglas, no IA.');});
$('real-mode').addEventListener('click',()=>{const pin=$('access-pin').value.trim();if(!pin){toast('El PIN de acceso es necesario para conectar las API.');return}accessPin=pin;sessionStorage.setItem('civitas-access-pin',pin);pause();state.mode='api';render();$('ai-dialog').close();toast('Modo API preparado. Se verificará la conexión al avanzar un día.');});
function inspectPerson({p,c}){$('person-name').textContent=p.name+' · '+c.name;const fields=[['Trabajo',{farmer:'Agricultura',water:'Recolecta agua',wood:'Tala de madera',stone:'Cantera',builder:'Construcción',explorer:'Exploración',child:'Menor de edad'}[p.role]||p.role],['Edad',Math.round(p.age)+' años'],['Salud',Math.round(p.health)+'%'],['Hambre',Math.round(p.hunger)+' / 100'],['Sed',Math.round(p.thirst)+' / 100'],['Felicidad',Math.round(p.happiness)+'%'],['Confianza en gobierno',Math.round(p.trust??75)+'%'],['Acción ciudadana',p.civicAction==='protest'?'Protestando':p.civicAction==='refuse'?'Se niega a trabajar':'Trabajando'],['Último recuerdo',p.memories?.at(-1)||'Sin eventos destacados']];$('person-info').innerHTML=fields.map(([k,v])=>`<div><span>${escapeHTML(k)}</span>${escapeHTML(v)}</div>`).join('');$('person-dialog').showModal()}
try{view=initWorld($('scene'),inspectPerson);document.querySelector('.scene-loading')?.remove();}catch(err){console.error(err);toast('No fue posible cargar el escenario 3D: '+err.message)}
render();
