/* CIVITAS — ciudadanos autónomos: necesidades, confianza, protesta, migración y autogobierno.
   Las decisiones son agentes basados en estado y probabilidades; NO son llamadas LLM.
   Ningún evento social está programado para suceder en un día concreto. */
import {hasContact} from './contact.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const round=n=>Math.round(n*10)/10;
const traitPrecision=n=>Math.round(n*1000)/1000;
const trait=(id,n)=>{let h=2166136261;for(const ch of String(id)+n)h=Math.imul(h^ch.charCodeAt(0),16777619);return ((h>>>0)%1000)/1000};
function initializePerson(p){
 if(!p.personality){
  const individual=(p.id||'').replace(/^.*?-/,'');
  p.personality={
   independence:traitPrecision(.20+trait(individual,3)*.78),
   sociability:traitPrecision(.20+trait(individual,7)*.78),
   empathy:traitPrecision(.20+trait(individual,11)*.78),
   risk:traitPrecision(.18+trait(individual,17)*.75)
  };
 }
 if(!Number.isFinite(p.trust))p.trust=Math.round(62+trait((p.id||'').replace(/^.*?-/,''),21)*24);
 if(!Array.isArray(p.memories))p.memories=[];
 if(!p.civicAction)p.civicAction='work';
}
export function ensureSociety(c){
 if(!c.government)c.government={system:'ai',legitimacy:75,protestDays:0,protests:0,workRefusals:0,migrations:0,councils:0,participants:0,discontent:0};
 for(const p of c.people)initializePerson(p);
 return c.government;
}
const remember=(p,message)=>{p.memories.push(message);if(p.memories.length>5)p.memories.shift()};
export const societySummary=c=>{
 const g=ensureSociety(c),n=Math.max(1,c.people.length);
 return {system:g.system,legitimacy:Math.round(g.legitimacy),protesters:g.participants,unrest:Math.round(g.discontent),
 workRefusals:g.workRefusals,migrations:g.migrations,protests:g.protests,
 averageTrust:Math.round(c.people.reduce((sum,p)=>sum+p.trust,0)/n),
 personalStories:c.people.filter(p=>p.memories.length).slice(0,4).map(p=>({name:p.name,trust:Math.round(p.trust),lastMemory:p.memories.at(-1)}))};
};
export function citizenCouncilDecision(c,state,base){
 const society=societySummary(c);
 const hungry=c.people.filter(p=>p.hunger>30).length;
 const thirsty=c.people.filter(p=>p.thirst>30).length;
 const priority=thirsty>hungry?'water':hungry>0?'farmer':base.priority;
 return {...base,priority,laborPlan:null,civicPolicy:'dialogue',stance:!hasContact(state)?'isolation':base.stance,
  reason:'El consejo ciudadano priorizó '+(priority==='water'?'el acceso al agua':priority==='farmer'?'la alimentación':'las necesidades colectivas')+
  ' mediante una decisión participativa ('+society.averageTrust+'% de confianza media).'};
}
export function socialDay(s,c,random,log,fraction=1){
 const g=ensureSociety(c),n=c.people.length;
 if(n===0){g.legitimacy=0;g.participants=0;return}
 const publicPolicy=c.policy?.civicPolicy||'none';
 const hungry=c.people.filter(p=>p.hunger>45||p.thirst>40).length;
 let foodCost=0,waterCost=0;
 if(publicPolicy==='relief'&&c.resources.food>=n*.2&&c.resources.water>=n*.25){
  foodCost=round(n*.2*fraction);waterCost=round(n*.25*fraction);
  c.resources.food=round(c.resources.food-foodCost);c.resources.water=round(c.resources.water-waterCost);
 }
 const distress=hungry/n;
 let protesters=0,refusals=0;
 for(const p of c.people){
  initializePerson(p);
  const needs=(p.hunger*.45+p.thirst*.58+(100-p.health)*.16)/100;
  const strain=p.fatigue>76?1.7:0;
  const neglect=(distress>.24&&['builder','stone','wood'].includes(p.role))?1.8:0;
  const repressive=publicPolicy==='coercion'?2.2*(.5+p.personality.independence):0;
  const compassionate=publicPolicy==='dialogue'?1.2:foodCost>0?2.2:0;
  const basic=(needs<.25&&p.health>65)?1.4:-Math.min(12,needs*9+strain+neglect);
  const peer=c.people.length?Math.max(0,45-g.legitimacy)*p.personality.sociability*.06:0;
  p.trust=clamp(round(p.trust+(basic+compassionate-repressive-peer)*fraction),0,100);
  p.refusesWork=false;p.civicAction='work';
  if(p.age>=15&&g.system==='ai'&&p.trust<40){
   const resistance=clamp((40-p.trust)/80*p.personality.independence*(.5+needs),0,.55);
   if(random()<resistance*fraction){p.refusesWork=true;p.civicAction='refuse';refusals++;}
   if(p.trust<28&&p.personality.sociability>.36&&random()<resistance*.75*fraction){
    p.civicAction='protest';p.refusesWork=true;protesters++;
   }
  }
  if(p.civicAction!=='work'&&random()<.12*fraction)remember(p,'Cuestioné las decisiones del gobierno ante las dificultades de nuestra comunidad.');
 }
 const avg=c.people.reduce((sum,p)=>sum+p.trust,0)/n;
 g.legitimacy=round(avg);
 g.discontent=round(c.people.filter(p=>p.trust<35).length/n*100);
 g.participants=protesters;
 if(refusals>0){g.workRefusals+=refusals;if(random()<.26*fraction)log(c.id,refusals+' habitantes se negaron a trabajar por descontento con el gobierno.','danger');}
 if(protesters>=Math.max(2,Math.ceil(n*.25))){
  g.protests++;g.protestDays++;
  log(c.id,protesters+' ciudadanos organizaron una protesta; reclaman cambios en el gobierno.','danger');
 }else g.protestDays=Math.max(0,g.protestDays-1);
 if(g.system==='ai'&&g.protestDays>=2&&g.discontent>=48){
  const organizers=c.people.filter(p=>p.trust<30&&p.personality.independence>.45);
  const support=organizers.length/n;
  if(support>=.25&&random()<clamp((g.discontent/100)*support*.33*fraction,0,.4*fraction)){
   g.system='council';g.councils++;g.protestDays=0;
   for(const p of c.people)if(p.trust<40)remember(p,'Participé en el cambio hacia un consejo ciudadano.');
   log(c.id,'Tras organizarse y reunir apoyo, los habitantes sustituyeron la administración de la IA por un consejo ciudadano.','danger');
  }
 }
}
export function autonomousMigration(s,random,log,housingOf){
 if(!hasContact(s))return;
 const [a,b]=s.civilizations;
 for(const [from,to] of [[a,b],[b,a]]){
  ensureSociety(from);ensureSociety(to);
  const candidates=[...from.people].filter(p=>p.age>=16&&p.trust<25&&p.health>25);
  for(const p of candidates){
   if(!from.people.includes(p)||to.people.length>=housingOf(to)||random()>.025*p.personality.risk)continue;
   const fromAvg=from.people.reduce((x,y)=>x+y.happiness,0)/Math.max(1,from.people.length);
   const toAvg=to.people.reduce((x,y)=>x+y.happiness,0)/Math.max(1,to.people.length);
   if(toAvg<fromAvg+8||random()>.6)continue;
   from.people.splice(from.people.indexOf(p),1);
   to.people.push(p);p.x=to.side*18;p.z=0;p.trust=clamp(p.trust+18,0,100);
   p.civicAction='work';p.refusesWork=false;
   remember(p,'Abandoné mi comunidad y me instalé en '+to.name+' en busca de mejores condiciones.');
   from.government.migrations++;
   log('world',p.name+' emigró desde '+from.name+' hacia '+to.name+' por descontento y mejores condiciones de vida.','world');
  }
 }
}
