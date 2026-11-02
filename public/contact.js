/* Bridge lifecycle is driven by real construction rather than a fixed day. */
export const BRIDGE_COST={wood:8,stone:3};
// UTF-16 code units, matching <textarea maxlength> and String.length.
export const MESSAGE_LIMIT=1200;
const round=n=>Math.round(n*100)/100;
export function ensureBridge(s){
 if(s.bridge)return s.bridge;
 const legacy=Number.isFinite(s.contactDay)&&s.contactDay>0&&s.day>=s.contactDay;
 s.bridge={status:legacy?'complete':'idle',progress:legacy?1:0,startedBy:legacy?'legacy':null,contributors:[],startedDay:null,completedDay:legacy?s.day:null};
 if(!Array.isArray(s.messages))s.messages=[];
 return s.bridge;
}
export function hasContact(s){return ensureBridge(s).status==='complete';}
export function bridgeSummary(s){
 const b=ensureBridge(s);return {status:b.status,progress:b.progress,percent:Math.round(b.progress*100),materialCost:BRIDGE_COST};
}
export function beginBridge(s,c,log){
 const b=ensureBridge(s);
 if(b.status==='complete'||b.contributors.includes(c.id))return false;
 const cost=b.status==='idle'?BRIDGE_COST:{wood:3,stone:1};
 if(!c.people.length||c.resources.wood<cost.wood||c.resources.stone<cost.stone){
  log(c.id,'No hay materiales suficientes para el puente.','danger');return false;
 }
 c.resources.wood=round(c.resources.wood-cost.wood);
 c.resources.stone=round(c.resources.stone-cost.stone);
 if(b.status==='idle'){b.status='building';b.startedBy=c.id;b.startedDay=s.day;}
 b.contributors.push(c.id);
 log(c.id,c.name+' inició obras en el paso del río con '+cost.wood+' madera y '+cost.stone+' piedra.','build');
 return true;
}
export function advanceBridge(s,log){
 const b=ensureBridge(s);if(b.status!=='building')return;
 const builders=s.civilizations.reduce((total,c)=>total+(b.contributors.includes(c.id)?
  c.people.filter(p=>p.role==='builder'&&p.health>10&&p.age>=16&&!p.refusesWork&&p.civicAction!=='protest').length:0),0);
 if(!builders)return;
 const factor=s.mode==='manual'?1:3.2;
 b.progress=Math.min(1,round(b.progress+factor*(.34+.19*Math.min(4,builders))));
 if(b.progress===1){
  b.status='complete';b.completedDay=s.day;b.completedHour=s.hour||0;
  log('world','El puente quedó terminado. Las civilizaciones pueden comunicarse por primera vez.','world');
 }else log('world','Construcción del puente: '+Math.round(b.progress*100)+'%.','build');
}
export function recordMessages(s,log){
 if(!hasContact(s))return;
 if(!Array.isArray(s.messages))s.messages=[];
 for(const c of s.civilizations){
  const txt=String(c.policy?.message||'').trim();
  if(!txt||!c.people.length)continue;
  const msg={id:'m'+s.eventId,from:c.id,fromName:c.name,day:s.day,hour:s.hour||0,text:txt.slice(0,MESSAGE_LIMIT)};
  s.messages.push(msg);
  log(c.id,c.name+' comunicó: «'+msg.text+'»','message');
 }
 s.messages=s.messages.slice(-160);
}
export function dialogueSummary(s){
 return hasContact(s)?(s.messages||[]).slice(-12):[];
}
