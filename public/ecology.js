/* CIVITAS — common ecological laws, identical for both territories. */
export const BIOMES=[
 {id:'valley',name:'Praderas del asentamiento',unlock:0,x:19,z:5,threat:0,stock:{wood:42,stone:22,water:72,food:45},renew:{wood:.22,stone:0,water:2.8,food:.8}},
 {id:'river',name:'Ribera y manantiales',unlock:0,x:10,z:-12,threat:0,stock:{wood:23,stone:12,water:195,food:40},renew:{wood:.15,stone:0,water:21,food:.8}},
 {id:'forest',name:'Bosque profundo',unlock:7,x:42,z:-19,threat:.06,stock:{wood:205,stone:9,water:18,food:52},renew:{wood:1.2,stone:0,water:.7,food:1.6}},
 {id:'hills',name:'Cordillera rocosa',unlock:17,x:53,z:20,threat:.025,stock:{wood:29,stone:225,water:22,food:18},renew:{wood:.12,stone:0,water:.6,food:.3}},
 {id:'lagoon',name:'Laguna escondida',unlock:29,x:32,z:23,threat:.025,stock:{wood:44,stone:18,water:320,food:95},renew:{wood:.27,stone:0,water:17,food:2}},
 {id:'frontier',name:'Tierras salvajes',unlock:44,x:58,z:-14,threat:.10,stock:{wood:155,stone:114,water:44,food:87},renew:{wood:.65,stone:0,water:1,food:1.2}}
];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const rnd=x=>Math.round(x*10)/10;
export function ensureEcology(c){
 if(c.ecology&&Array.isArray(c.ecology.zones))return c.ecology;
 c.ecology={search:0,soil:88,attacks:0,zones:BIOMES.map(b=>({...b,discovered:b.unlock===0,stock:{...b.stock},max:{...b.stock},renew:{...b.renew}}))};
 return c.ecology;
}
export function knownStock(c,key){
 const e=ensureEcology(c);
 return rnd(e.zones.filter(z=>z.discovered).reduce((sum,z)=>sum+(z.stock[key]||0),0));
}
export function takeNatural(c,key,amount){
 const e=ensureEcology(c);let left=Math.max(0,amount);
 for(const zone of e.zones){
  if(!zone.discovered||left<=0)continue;
  const qty=Math.min(left,zone.stock[key]||0);
  zone.stock[key]=rnd(Math.max(0,(zone.stock[key]||0)-qty));left-=qty;
 }
 return rnd(Math.max(0,amount-left));
}
export function environmentDay(s,c,workers,productive,infra,random,log,fraction=1){
 const eco=ensureEcology(c),rain=s.weather==='Lluvioso',drought=s.weather==='Sequía',storm=s.weather==='Tormenta';
 for(const z of eco.zones){
  for(const key of ['wood','water','food']){
   let regen=z.renew[key]*(key==='water'?(drought?.12:rain?1.75:storm?1.5:1):(drought?.45:rain?1.25:1));
   z.stock[key]=rnd(Math.min(z.max[key],z.stock[key]+regen*fraction));
  }
 }
 const scouting=workers.explorer*(c.policy.priority==='explorer'?1.5:.72)*productive*(storm?.45:1);
 eco.search=rnd(eco.search+scouting*fraction);
 for(const z of eco.zones){
  if(!z.discovered&&eco.search>=z.unlock){
   z.discovered=true;
   log(c.id,'Exploradores descubrieron '+z.name.toLowerCase()+'. Nuevas reservas naturales están disponibles.','good');
  }
 }
 // Cultivated soil is renewable but overuse and weather reduce yields.
 eco.soil=clamp(eco.soil+((rain?2.1:drought?-1.9:1.0)-workers.farmer*.22)*fraction,8,100);
 const season=Math.max(.56,1+Math.sin(s.day/8)*.16);
 const foodYield=workers.farmer*(3.7+infra.farms*.95)*productive*season*(eco.soil/100)*(drought?.38:storm?.65:1)*fraction;
 const waterYield=takeNatural(c,'water',workers.water*(6.1+infra.wells*1.4)*productive*fraction);
 const woodYield=takeNatural(c,'wood',workers.wood*(3.1+infra.yards*1.1)*productive*fraction);
 const stoneYield=takeNatural(c,'stone',workers.stone*2.5*productive*fraction);
 // Explorers can forage in discovered natural areas rather than spawning free resources.
 const forage=takeNatural(c,'food',workers.explorer*1.1*productive*fraction);
 const exposed=c.people.filter(p=>p.role==='explorer'||p.role==='wood');
 const dangerous=eco.zones.filter(z=>z.discovered&&z.threat>0);
 if(exposed.length&&dangerous.length){
  const risk=Math.max(...dangerous.map(z=>z.threat));
  const protection=c.buildings.filter(b=>b.kind==='watchtower'&&b.progress===1).length;
  const exposure=Math.min(.30,risk*exposed.length*.34*(storm?1.5:1)/(1+protection*.65));
  if(random()<exposure*fraction){
   const victim=exposed[Math.floor(random()*exposed.length)];
   const injury=Math.round(11+random()*25);
   victim.health=clamp(victim.health-injury,0,100);victim.happiness=clamp(victim.happiness-9,0,100);
   eco.attacks++;
   log(c.id,'Un animal salvaje hirió a '+victim.name+' durante una expedición ('+injury+' de daño).','danger');
  }
 }
 if(storm&&random()<.14*fraction){
  const crops=Math.min(c.resources.food,2+Math.floor(random()*6));
  c.resources.food=rnd(Math.max(0,c.resources.food-crops));
  log(c.id,'La tormenta dañó las cosechas y destruyó '+crops+' unidades de alimentos.','danger');
 }
 return {food:rnd(foodYield+forage),water:waterYield,wood:woodYield,stone:stoneYield};
}
export function environmentSummary(c){
 const eco=ensureEcology(c);
 return {exploration:eco.search,soil:rnd(eco.soil),zonesDiscovered:eco.zones.filter(z=>z.discovered).length,zonesTotal:eco.zones.length,knownStocks:{wood:knownStock(c,'wood'),stone:knownStock(c,'stone'),water:knownStock(c,'water')},areas:eco.zones.filter(z=>z.discovered).map(z=>({id:z.id,name:z.name,wood:rnd(z.stock.wood),stone:rnd(z.stock.stone),water:rnd(z.stock.water),faunaRisk:z.threat})),nextRegion:eco.zones.find(z=>!z.discovered)?.unlock??null,animalAttacks:eco.attacks};
}
