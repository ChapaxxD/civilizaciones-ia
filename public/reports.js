/* CIVITAS — Auditoría reproducible del turno.
   Ningún resultado se deduce del relato de la IA: solo del estado físico
   y los eventos emitidos por el motor tras aplicar las órdenes. */
import {BUILDINGS} from './engine.js';
const round=x=>Math.round((Number(x)||0)*10)/10;
const keys=['food','water','wood','stone'];
const numbers=o=>Object.fromEntries(keys.map(k=>[k,round(o?.[k]||0)]));
const stamp=(day,hour)=>'Día '+day+' · '+String(hour).padStart(2,'0')+':00';
const progress=b=>Math.max(0,Math.min(100,Math.round((Number(b.progress)||0)*100)));
export function projectPortfolio(c){
 const active=[],complete=[];
 (c.buildings||[]).forEach((b,index)=>{
  const v={id:index+1,kind:b.kind,name:BUILDINGS[b.kind]?.label||'Edificio',progress:progress(b),prioritized:c.focusProjectId===index+1,
  status:b.progress>=1?'Completado':'En construcción',startedDay:Number.isInteger(b.startedDay)?b.startedDay:null,
  startedHour:Number.isInteger(b.startedHour)?b.startedHour:null};
  (v.progress>=100?complete:active).push(v);
 });
 return {active,complete:complete.slice(-4).reverse(),completedTotal:complete.length,total:(c.buildings||[]).length};
}
export function captureTurn(s){
 return {id:Number(s.eventId||0),day:Number(s.day||0)+1,startHour:Number(s.hour||0),
  factions:Object.fromEntries((s.civilizations||[]).map(c=>[c.id,{population:c.people.length,
   births:c.births||0,deaths:c.deaths||0,resources:numbers(c.resources),
   buildings:(c.buildings||[]).map(b=>({kind:b.kind,progress:progress(b)}))}]))};
}
const physicalEvents=events=>events.filter(e=>['build','good','danger'].includes(e.type)||/recolecci[oó]n dirigida|materiales|zonas|trabajadores|racionamiento|expedici[oó]n/i.test(e.text||'')).slice(0,7);
export function completeTurn(s,before,mode){
 if(!before||!before.factions)return [];
 if(!Array.isArray(s.turnReports))s.turnReports=[];
 const day=before.day,startHour=before.startHour;
 const endHour=mode==='manual'?startHour+6:24;
 const newEvents=(s.events||[]).filter(e=>Number(e.id)>=before.id);
 const reports=[];
 for(const c of s.civilizations||[]){
  const prev=before.factions[c.id];if(!prev)continue;
  const inventory=numbers(c.resources), net=Object.fromEntries(keys.map(k=>[k,round(inventory[k]-prev.resources[k])]));
  const known=(c.buildings||[]),previous=prev.buildings||[];
  const newBuildings=known.slice(previous.length).map(x=>BUILDINGS[x.kind]?.label||'Edificio');
  const finished=known.filter((b,i)=>b.progress>=1&&i<previous.length&&previous[i].progress<100).map(b=>BUILDINGS[b.kind]?.label||'Edificio');
  const ownEvents=physicalEvents(newEvents.filter(e=>e.who===c.id));
  const report={civilization:c.id,day,startHour,endHour,mode:mode||'demo',population:c.people.length,
    populationDelta:c.people.length-prev.population,births:(c.births||0)-prev.births,deaths:(c.deaths||0)-prev.deaths,
    resources:inventory,net,newBuildings,finished,
    orders:(c.lastDecision?.actions||[]).map(a=>({...a})),
    priority:c.lastDecision?.priority||null,events:ownEvents.map(e=>({type:e.type,text:String(e.text||'').slice(0,260)}))};
  c.lastTurnReport=report;
  reports.push(report);
 }
 s.turnReports.unshift({day,startHour,endHour,reports});
 if(s.turnReports.length>32)s.turnReports.length=32;
 return reports;
}
export function reportCaption(report){
 if(!report)return 'Todavía no hay un turno registrado con seguimiento físico.';
 return stamp(report.day,report.startHour)+'–'+String(report.endHour).padStart(2,'0')+':00';
}
