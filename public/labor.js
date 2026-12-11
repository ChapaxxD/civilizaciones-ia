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
export function validateRestPlan(raw){
 if(raw===undefined||raw===null)return null;
 if(!Number.isSafeInteger(raw)||raw<0||raw>500)throw Error('restPlan debe ser un entero de 0 a 500 o null.');
 return raw;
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
export function assignWorkforce(c,priority='farmer',plan=null,restPlan=null){
 const eligible=eligiblePeople(c);
 for(const p of c.people||[])ensureCareer(p);
 const requested=validateRestPlan(restPlan);
 const tired=eligible.filter(p=>(Number(p.fatigue)||0)>=65).length;
 const autoRest=tired?Math.min(Math.ceil(tired/2),Math.floor(eligible.length/3)):0;
 const restCount=Math.min(eligible.length,requested===null?autoRest:requested);
 const ordered=[...eligible].sort((a,b)=>(Number(b.fatigue)||0)-(Number(a.fatigue)||0)||
  (Number(b.workStreak)||0)-(Number(a.workStreak)||0)||String(a.id).localeCompare(String(b.id)));
 const restingIds=new Set(ordered.slice(0,restCount).map(p=>p.id));
 const working=eligible.filter(p=>!restingIds.has(p.id));
 const counts=plannedCounts(working.length,plan,priority),assigned=new Map();
 for(const role of LABOR_ROLES){
  const stay=working.filter(p=>(p.role===role||p.previousRole===role)&&!assigned.has(p.id))
   .sort((a,b)=>b.skills[role]-a.skills[role]||String(a.id).localeCompare(String(b.id)));
  for(const p of stay.slice(0,counts[role]))assigned.set(p.id,role);
 }
 for(const role of LABOR_ROLES){
  const missing=counts[role]-[...assigned.values()].filter(x=>x===role).length;
  if(!missing)continue;
  const candidates=working.filter(p=>!assigned.has(p.id))
   .sort((a,b)=>b.skills[role]-a.skills[role]||String(a.id).localeCompare(String(b.id)));
  for(const p of candidates.slice(0,missing))assigned.set(p.id,role);
 }
 for(const p of c.people||[]){
  if(restingIds.has(p.id)){
   if(LABOR_ROLES.includes(p.role))p.previousRole=p.role;
   p.role='rest';p.resting=true;
  }else{
   p.resting=false;p.role=assigned.get(p.id)||'child';
   if(assigned.has(p.id))p.previousRole=p.role;
  }
 }
 c.allocation=counts;c.laborPlan=plan?{...plan}:null;c.restPlan=requested;c.restingCount=restCount;
 return counts;
}
const activeRole=(c,role)=>eligiblePeople(c).filter(p=>p.role===role&&!p.resting&&!p.refusesWork&&p.civicAction!=='protest'&&p.civicAction!=='refuse');
export function roleSkillMultiplier(c,role){
 const people=activeRole(c,role);if(!people.length)return 1;
 return round(1+clamp(people.reduce((v,p)=>v+(Number(p.skills?.[role])||0),0)/people.length,0,100)*.002);
}
export function fatigueFactor(p){
 return Math.max(.5,1-Math.max(0,clamp(Number(p.fatigue)||0,0,100)-35)*.007);
}
export function roleFatigueMultiplier(c,role){
 const people=activeRole(c,role);
 return people.length?round(people.reduce((v,p)=>v+fatigueFactor(p),0)/people.length):1;
}
export function roleEfficiency(c,role){
 return round(roleSkillMultiplier(c,role)*roleFatigueMultiplier(c,role));
}
export function updateFatigue(c,fraction=.25,housingCapacity=0){
 const scale=fraction*4;
 const housingQuality=.75+.5*Math.min(1,Math.max(0,housingCapacity)/Math.max(1,c.people.length));
 const loads={farmer:5,water:5,wood:7,stone:9,builder:8,explorer:6};
 const roles=c.lastLaborReport?.roles||{};
 for(const p of c.people||[]){
  const fatigue=clamp(Number(p.fatigue)||0,0,100);
  if(p.resting||!LABOR_ROLES.includes(p.role)){
   const needsFactor=(p.hunger>70||p.thirst>70)?.6:1;
   p.fatigue=round(clamp(fatigue-(p.resting?18*housingQuality:9)*needsFactor*scale,0,100));
   p.workStreak=0;
  }else if(p.refusesWork||p.civicAction==='refuse'||p.civicAction==='protest'){
   p.fatigue=round(clamp(fatigue-7*scale,0,100));p.workStreak=0;
  }else{
   const effort=roles[p.role]?.total>0?1:.4;
   const difficultNeeds=(p.hunger>70||p.thirst>70)?1.2:1;
   p.fatigue=round(clamp(fatigue+loads[p.role]*effort*difficultNeeds*scale,0,100));
   p.workStreak=(Number(p.workStreak)||0)+scale;
  }
  p.lastFatigueChange=round(p.fatigue-fatigue);
 }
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
 const {day,hour,worked,outputs,efficiencies,skillEffects={},fatigueEffects={},constructionPoints=0,explorationPoints=0,beforeSkills={}}=params;
 const entries=Object.fromEntries(LABOR_ROLES.map(role=>{
  const n=Math.max(0,Number(worked[role])||0);
  const raw=Number(outputs[role])||0;
  const total=round(Math.max(0,raw));
  const workers=eligiblePeople(c).filter(p=>p.role===role&&!p.refusesWork&&p.civicAction!=='refuse'&&p.civicAction!=='protest');
  const gain=round(workers.reduce((sum,p)=>sum+Math.max(0,(p.skills?.[role]||0)-(beforeSkills[p.id]?.[role]||0)),0));
  return [role,{role,label:roleNames[role],workers:n,total,perWorker:n?round(total/n):0,
   unit:role==='builder'?'puntos % de obra':role==='explorer'?'puntos de exploración':role==='farmer'?'alimentos':role==='water'?'agua':role==='wood'?'madera':'piedra',
   skillMultiplier:Number(skillEffects[role])||1,fatigueMultiplier:Number(fatigueEffects[role])||1,effectiveMultiplier:Number(efficiencies[role])||1,experienceEarned:gain}];
 }));
 const report={day,hour,roles:entries,resting:eligiblePeople(c).filter(p=>p.resting).length,measured:true,notes:'Producción por actividad registrada en el turno; excluye intercambios, regalos, consumo y caza. Agricultura incluye cultivo, exploración incluye recolección natural de alimentos solo cuando corresponde. Las obras miden puntos porcentuales acumulados; no equivalen a unidades de materiales.'};
 c.lastLaborReport=report;
 if(!Array.isArray(c.laborHistory))c.laborHistory=[];
 c.laborHistory.push(report);
 if(c.laborHistory.length>32)c.laborHistory.splice(0,c.laborHistory.length-32);
 return report;
}
export function laborSummary(c){
 const available=eligiblePeople(c),active=available.filter(p=>!p.resting);
 const allocation=Object.fromEntries(LABOR_ROLES.map(role=>[role,active.filter(p=>p.role===role).length]));
 const skills=Object.fromEntries(LABOR_ROLES.map(role=>{
  const people=active.filter(p=>p.role===role);
  const avg=people.reduce((sum,p)=>sum+(p.skills?.[role]||0),0)/Math.max(1,people.length);
  return [role,{label:roleNames[role],workers:people.length,meanExperience:round(avg),efficiency:roleEfficiency(c,role),fatigueMultiplier:roleFatigueMultiplier(c,role)}];
 }));
 const rest=available.filter(p=>p.resting);
 return {eligible:available.length,assigned:LABOR_ROLES.reduce((sum,role)=>sum+(allocation[role]||0),0),
  resting:rest.length,averageFatigue:round(available.reduce((sum,p)=>sum+clamp(Number(p.fatigue)||0,0,100),0)/Math.max(1,available.length)),
  actual:{...allocation},governmentPlan:c.laborPlan?{...c.laborPlan}:null,restPlan:c.restPlan??null,
  lastProductivity:c.lastLaborReport||null,productivityHistory:(c.laborHistory||[]).slice(-8),
  skills,unavailable:(c.people||[]).length-available.length,
  explanation:'laborPlan reparte trabajadores activos; restPlan fija cuántos descansan (null: rotación automática por fatiga). El descanso y la vivienda influyen en la recuperación; la fatiga reduce el rendimiento.',
  individuals:available.slice(0,30).map(p=>{
   const primary=p.resting?p.previousRole:p.role;
   const exp=round(Number(p.skills?.[primary])||0);
   const secondary=LABOR_ROLES.filter(role=>role!==primary)
    .map(role=>({role,experience:round(Number(p.skills?.[role])||0)}))
    .filter(x=>x.experience>0).sort((a,b)=>b.experience-a.experience).slice(0,2);
   return {id:p.id,name:p.name,role:p.role,previousRole:p.previousRole||null,resting:!!p.resting,
    experience:exp,level:Math.min(5,Math.floor(exp/20)+1),
    progressToNextLevel:exp>=100?100:round(exp%20/20*100),
    secondarySkills:secondary,health:Math.round(p.health),
    fatigue:round(clamp(Number(p.fatigue)||0,0,100)),energy:round(100-clamp(Number(p.fatigue)||0,0,100)),
    workStreak:Number(p.workStreak)||0,fatigueDelta:Number.isFinite(p.lastFatigueChange)?p.lastFatigueChange:null,refusesWork:!!p.refusesWork||p.civicAction==='protest'};
  })};
}
