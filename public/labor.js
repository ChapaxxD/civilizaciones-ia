/* CIVITAS LAB — career and labor planning without scripted outcomes.
   A labor plan is optional. With no plan, the legacy emergency allocation
   remains. With a plan, the AI's proportions are honored without mandatory
   farmer/water quotas. No labor plan directly produces resources. */
export const LABOR_ROLES=['farmer','water','wood','stone','builder','explorer'];
const roleNames={farmer:'Agricultura',water:'Agua',wood:'Madera',stone:'Minería',builder:'Construcción',explorer:'Exploración'};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const round=x=>Math.round(x*100)/100;
export function validateLaborPlan(raw){
 if(raw===undefined||raw===null)return null;
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('laborPlan debe ser un objeto con los seis oficios.');
 const extra=Object.keys(raw).filter(k=>!LABOR_ROLES.includes(k));
 if(extra.length)throw Error('laborPlan incluye oficios desconocidos: '+extra.join(', '));
 const result={},missing=LABOR_ROLES.filter(k=>!(k in raw));
 if(missing.length)throw Error('laborPlan debe incluir los seis oficios: falta '+missing.join(', '));
 for(const role of LABOR_ROLES){
  const n=raw[role];
  if(!Number.isSafeInteger(n)||n<0||n>500)throw Error('laborPlan.'+role+' debe ser un entero de 0 a 500.');
  result[role]=n;
 }
 if(!LABOR_ROLES.some(k=>result[k]>0))throw Error('laborPlan necesita al menos un trabajador deseado.');
 return result;
}
export function eligiblePeople(c){
 return (c.people||[]).filter(p=>Number(p.age)>=16&&Number(p.health)>10);
}
export function ensureCareer(p){
 if(!p.skills||typeof p.skills!=='object'||Array.isArray(p.skills))p.skills={};
 for(const role of LABOR_ROLES)if(!Number.isFinite(p.skills[role]))p.skills[role]=0;
 return p.skills;
}
function legacyAllocation(n,priority){
 const counts=Object.fromEntries(LABOR_ROLES.map(k=>[k,0]));
 const focus=priority==='food'?'farmer':priority==='build'?'builder':priority;
 if(n>=1)counts.farmer=1;
 if(n>=2)counts.water=1;
 if(n>=7){counts.farmer=Math.max(1,Math.floor(n*.20));counts.water=Math.max(1,Math.floor(n*.20));}
 for(const role of ['wood','stone','builder','explorer'])if(n>=6)counts[role]=Math.max(1,Math.floor(n*.10));
 let used=Object.values(counts).reduce((a,b)=>a+b,0);
 while(used>n)for(const key of ['explorer','stone','builder','wood','water','farmer'])if(used>n&&counts[key]>0){counts[key]--;used--;}
 while(used<n){counts[LABOR_ROLES.includes(focus)?focus:'farmer']++;used++;}
 return counts;
}
export function plannedCounts(n,plan,priority='farmer'){
 if(!plan)return legacyAllocation(n,priority);
 const normalized=validateLaborPlan(plan),sum=Object.values(normalized).reduce((a,b)=>a+b,0);
 const buckets=LABOR_ROLES.map((role,i)=>{
  const exact=normalized[role]*n/sum;
  return {role,i,whole:Math.floor(exact),fraction:exact-Math.floor(exact)};
 });
 let remainder=n-buckets.reduce((a,b)=>a+b.whole,0);
 for(const v of [...buckets].sort((a,b)=>b.fraction-a.fraction||a.i-b.i)){
  if(remainder--<=0)break;
  v.whole++;
 }
 return Object.fromEntries(buckets.map(v=>[v.role,v.whole]));
}
export function assignWorkforce(c,priority='farmer',plan=null){
 const eligible=eligiblePeople(c);
 for(const p of c.people||[])ensureCareer(p);
 const counts=plannedCounts(eligible.length,plan,priority),assigned=new Map();
 // Existing experience and occupations influence who moves first. The
 // government selects proportions, not puppet-like control of every person.
 for(const role of LABOR_ROLES){
  const stay=eligible.filter(p=>p.role===role&&!assigned.has(p.id))
   .sort((a,b)=>b.skills[role]-a.skills[role]||String(a.id).localeCompare(String(b.id)));
  for(const p of stay.slice(0,counts[role]))assigned.set(p.id,role);
 }
 for(const role of LABOR_ROLES){
  let missing=counts[role]-[...assigned.values()].filter(x=>x===role).length;
  if(!missing)continue;
  const candidates=eligible.filter(p=>!assigned.has(p.id))
   .sort((a,b)=>b.skills[role]-a.skills[role]||String(a.id).localeCompare(String(b.id)));
  for(const p of candidates.slice(0,missing))assigned.set(p.id,role);
 }
 for(const p of c.people||[])p.role=assigned.get(p.id)||'child';
 c.allocation=counts;c.laborPlan=plan?{...plan}:null;
 return counts;
}
export function roleEfficiency(c,role){
 const active=eligiblePeople(c).filter(p=>p.role===role&&!p.refusesWork&&p.civicAction!=='protest'&&p.civicAction!=='refuse');
 if(!active.length)return 1;
 const avg=active.reduce((sum,p)=>sum+(Number(p.skills?.[role])||0),0)/active.length;
 return round(1+clamp(avg,0,100)*.002);
}
export function trainWorkers(c,performed,fraction=1){
 for(const p of eligiblePeople(c)){
  if(p.refusesWork||p.civicAction==='protest'||p.civicAction==='refuse'||!performed[p.role])continue;
  ensureCareer(p);
  p.skills[p.role]=round(clamp(p.skills[p.role]+3*fraction,0,100));
 }
}

/* Register only measured production and construction outcomes. No estimation
   from stock deltas: consumption, trade, wildlife and donations are separate. */
export function recordLaborShift(c,params){
 const {day,hour,worked,outputs,efficiencies,constructionPoints=0,explorationPoints=0,beforeSkills={}}=params;
 const entries=Object.fromEntries(LABOR_ROLES.map(role=>{
  const n=Math.max(0,Number(worked[role])||0);
  const raw=Number(outputs[role])||0;
  const total=round(Math.max(0,raw));
  const workers=eligiblePeople(c).filter(p=>p.role===role&&!p.refusesWork&&p.civicAction!=='refuse'&&p.civicAction!=='protest');
  const gain=round(workers.reduce((sum,p)=>sum+Math.max(0,(p.skills?.[role]||0)-(beforeSkills[p.id]?.[role]||0)),0));
  return [role,{role,label:roleNames[role],workers:n,total,perWorker:n?round(total/n):0,
   unit:role==='builder'?'puntos % de obra':role==='explorer'?'puntos de exploración':role==='farmer'?'alimentos':role==='water'?'agua':role==='wood'?'madera':'piedra',
   skillMultiplier:Number(efficiencies[role])||1,experienceEarned:gain}];
 }));
 const report={day,hour,roles:entries,measured:true,notes:'Producción por actividad registrada en el turno; excluye intercambios, regalos, consumo y caza. Agricultura incluye cultivo, exploración incluye recolección natural de alimentos solo cuando corresponde. Las obras miden puntos porcentuales acumulados; no equivalen a unidades de materiales.'};
 c.lastLaborReport=report;
 if(!Array.isArray(c.laborHistory))c.laborHistory=[];
 c.laborHistory.push(report);
 if(c.laborHistory.length>32)c.laborHistory.splice(0,c.laborHistory.length-32);
 return report;
}
export function laborSummary(c){
 const available=eligiblePeople(c),allocation=Object.fromEntries(LABOR_ROLES.map(role=>[role,available.filter(p=>p.role===role).length]));
 const skills=Object.fromEntries(LABOR_ROLES.map(role=>{
  const persons=available.filter(p=>p.role===role),avg=persons.reduce((sum,p)=>sum+(p.skills?.[role]||0),0)/Math.max(1,persons.length);
  return [role,{label:roleNames[role],workers:persons.length,meanExperience:round(avg),efficiency:roleEfficiency(c,role)}];
 }));
 return {eligible:available.length,assigned:LABOR_ROLES.reduce((sum,role)=>sum+(allocation[role]||0),0),
  actual:{...allocation},governmentPlan:c.laborPlan?{...c.laborPlan}:null,
  lastProductivity:c.lastLaborReport||null,productivityHistory:(c.laborHistory||[]).slice(-8),
  skills,unavailable:(c.people||[]).length-available.length,
  explanation:'Si el gobierno define laborPlan, se aplica su reparto relativo sin cupos obligatorios. Las cifras se ajustan proporcionalmente si cambia la población apta. La experiencia mejora la eficacia gradualmente; la protesta y la enfermedad pueden impedir trabajar.',
  individuals:available.slice(0,30).map(p=>({id:p.id,name:p.name,role:p.role,
   experience:round(Number(p.skills?.[p.role])||0),health:Math.round(p.health),
   refusesWork:!!p.refusesWork||p.civicAction==='protest'}))};
}
