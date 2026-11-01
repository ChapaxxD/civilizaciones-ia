/* CIVITAS — 3D art direction: distinct citizens, animals, sites and landscapes.
   All models are visual representations. Animal behavior is illustrative until
   persistent animal agents are implemented in the simulation engine. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import {constructionStage,progressPercent} from './visual-state.js';
const cache=new Map();
const material=(hex,roughness=1)=>{
 const key=String(hex)+'|'+roughness;
 if(!cache.has(key))cache.set(key,new THREE.MeshStandardMaterial({color:hex,roughness,metalness:roughness<.7?.06:0}));
 return cache.get(key);
};
const gSphere=new THREE.SphereGeometry(1,10,8);
const gIco=new THREE.IcosahedronGeometry(1,1);
const gBox=new THREE.BoxGeometry(1,1,1);
const gCylinder=new THREE.CylinderGeometry(1,1,1,10);
function piece(geometry,color,x=0,y=0,z=0,sx=1,sy=1,sz=1){
 const o=new THREE.Mesh(geometry,typeof color==='number'?material(color):color);
 o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;return o;
}
const cube=(color,x,y,z,w,h,d)=>piece(gBox,color,x,y,z,w,h,d);
const orb=(color,x,y,z,w,h,d,geo=gSphere)=>piece(geo,color,x,y,z,w,h,d);
const column=(color,x,y,z,r,h)=>piece(gCylinder,color,x,y,z,r,h,r);
const cone=(color,x,y,z,r,h,n=8)=>piece(new THREE.ConeGeometry(r,h,n),color,x,y,z);
const hash=value=>{let x=2166136261;for(const ch of String(value))x=Math.imul(x^ch.charCodeAt(0),16777619);return x>>>0};
function attach(parent,...objects){for(const item of objects)parent.add(item);return parent}
export function makeTree(x,z,scale=1,seed=0){
 const g=new THREE.Group(),shape=hash(seed+x+':'+z),height=2.7+(shape%10)*.10;
 g.position.set(x,.44,z);g.scale.setScalar(scale);
 const bark=[0x766047,0x85694e,0x685742][shape%3];
 attach(g,column(bark,0,height*.47,0,.31,height*.96));
 const greens=[0x4e8a64,0x397451,0x60976a,0x477d59,0x70975d],color=greens[shape%greens.length];
 for(let i=0;i<4;i++){
  const phase=i*2.4+(shape%7);
  attach(g,orb(color,Math.sin(phase)*.47,height*.73+Math.sin(i)*.32,Math.cos(phase)*.34,1.08,.93,.95,gIco));
 }
 attach(g,orb(greens[(shape+2)%greens.length],0,height+ .23,0,1.1,1.05,1.05,gIco));
 return g;
}
export function makeBush(x,z,seed=0){
 const h=hash(seed+'bush'),g=new THREE.Group();g.position.set(x,.53,z);
 const colors=[0x557e50,0x67965d,0x407a67];
 for(let i=0;i<3;i++)attach(g,orb(colors[(h+i)%3],Math.sin(i*2.2)*.48,.28,Math.cos(i*2.2)*.3,.60,.48,.49,gIco));
 return g;
}
export function makeRock(x,z,size=1){
 const g=new THREE.Group(),a=orb(0x87938d,0,.32,0,size,size*.65,size*.82,gIco);
 a.rotation.y=x+z;a.rotation.z=.12;g.position.set(x,.54,z);g.add(a);
 if(size>1.15)attach(g,orb(0xa5afa0,size*.47,.22,-size*.21,size*.29,size*.29,size*.39,gIco));
 return g;
}
function limb(color,x,y,z,thickness,length,pivot,foot=false){
 const group=new THREE.Group();group.position.set(x,y,z);
 attach(group,orb(color,0,-length*.52,0,thickness,length*.51,thickness*.95),
  orb(color,0,-length,0,thickness*.82,thickness*.16,thickness*.82));
 if(foot)attach(group,orb(0x35434a,0,-length-.09,.13,thickness*1.18,.16,thickness*1.6));
 group.userData.pivot=pivot;return group;
}
function tool(role,hand){
 const g=new THREE.Group();g.position.set(0,-.67,.12);
 const metal=0xb3c1bf,handle=0x8f6744;
 if(role==='builder'){
  attach(g,column(handle,0,-.03,0,.06,.52),cube(metal,0,.24,0,.45,.17,.18));
 }else if(role==='stone'){
  attach(g,column(handle,0,-.02,0,.06,.67),cube(metal,-.08,.30,0,.55,.16,.17));
 }else if(role==='wood'){
  attach(g,column(handle,0,-.06,0,.07,.77),cube(metal,.18,.27,0,.38,.29,.12));
 }else if(role==='water'){
  const bucket=piece(new THREE.CylinderGeometry(.24,.21,.34,10),0x678d9e,0,-.26,.05);
  attach(g,bucket);const arc=piece(new THREE.TorusGeometry(.20,.025,5,12,Math.PI),metal,0,-.08,.05);
  arc.rotation.z=Math.PI;g.add(arc);
 }else if(role==='farmer'){
  attach(g,column(handle,0,-.11,0,.055,.64),cube(metal,.20,-.38,0,.45,.12,.13));
 }else if(role==='explorer'){
  attach(g,column(handle,0,-.08,0,.055,.88),orb(0xded6b3,0,.33,0,.09,.11,.09));
 }else return null;
 hand.add(g);return g;
}
export function makeCitizen(faction,p){
 const g=new THREE.Group(),h=hash(p.id||p.name||'citizen'),child=p.age<16||p.role==='child';
 const skin=[0xe0b08c,0xc18b68,0x9f6d54,0xefc7a4,0xb97a60][h%5];
 const outfit=[0x587d70,0x668d9b,0xb78b61,0x907a83,0x729075,0x8e9fa2][h%6];
 const accent=faction==='openai'?0x41c6aa:0xa99afa;
 const boots=0x37434d, hair=[0x302c2a,0x5a4236,0x816044,0x302c32,0x9a7452][(h>>>3)%5];
 const torso=orb(outfit,0,1.31,0,.47,.61,.29);
 attach(g,torso,orb(skin,0,2.08,0,.31,.39,.31),
  orb(hair,0,2.37,-.075,.35,.18,.32),orb(hair,0,2.20,-.25,.32,.24,.12),
  orb(0xf7f8f4,-.105,2.115,.276,.044,.054,.034),orb(0xf7f8f4,.105,2.115,.276,.044,.054,.034),
  orb(0x283c40,-.105,2.112,.305,.023,.031,.015),orb(0x283c40,.105,2.112,.305,.023,.031,.015),
  orb(skin,0,1.94,.29,.105,.11,.14));
 const badge=orb(accent,0,1.44,.30,.14,.11,.055);g.add(badge);
 if(p.civicAction==='protest'){
  // A raised placard appears only for an actual individual in protest.
  attach(g,column(0x987a55,-.61,2.29,-.08,.065,1.55),
   cube(0xe0c3a0,-.61,3.05,-.08,.83,.58,.13),
   cube(0xbf635d,-.61,3.12,.001,.60,.13,.025));
 }
 if(p.refusesWork||p.civicAction==='refuse'){
  // This is a refusal, not an ordinary working citizen.
  attach(g,orb(0xd6a56d,0,2.55,0,.23,.08,.20));
 }
 const leftLeg=limb(boots,-.20,.92,0,.20,.75,'leg',true),rightLeg=limb(boots,.20,.92,0,.20,.75,'leg',true);
 const leftArm=limb(outfit,-.52,1.72,0,.18,.65,'arm'),rightArm=limb(outfit,.52,1.72,0,.18,.65,'arm');
 attach(g,leftLeg,rightLeg,leftArm,rightArm);
 const role=child?'child':p.role;
 if(role==='explorer'){attach(g,cube(0x84775a,0,1.25,-.34,.65,.73,.30),cube(0xbdaa7e,0,1.30,-.51,.40,.27,.13));
  attach(g,orb(0xcdbb94,0,2.40,0,.49,.10,.43));}
 if(role==='farmer')attach(g,cube(0xd7ba8c,0,1.02,.30,.50,.45,.10));
 if(role==='builder')attach(g,orb(0xcbb46e,0,2.49,0,.45,.14,.44));
 if(role==='wood')attach(g,orb(0x755d4a,0,1.05,-.34,.35,.39,.20));
 if(role==='water')attach(g,orb(0x6ea9b4,0,1.36,.315,.17,.08,.035));
 if(!child)tool(role,rightArm);
 const scale=child?.72:(.9+(h%9)*.018);
 g.scale.setScalar(scale);
 g.userData.parts={leftLeg,rightLeg,leftArm,rightArm,torso};
 g.userData.role=role;
 g.traverse(o=>{if(o.isMesh)o.userData.personParent=g});
 return g;
}
export function animateCitizen(g,t,moving,working){
 const p=g.userData.parts;if(!p)return;
 const gait=Math.sin(t*7+g.position.x),strength=moving?1:working?.24:.02;
 p.leftLeg.rotation.x=gait*.64*strength;p.rightLeg.rotation.x=-gait*.64*strength;
 p.leftArm.rotation.x=-gait*.52*strength;p.rightArm.rotation.x=gait*.52*strength;
 if(!moving&&working){
  p.rightArm.rotation.x=-.37-Math.sin(t*5+g.position.z)*.55;
  p.leftArm.rotation.x=.15+Math.sin(t*3)*.22;
  p.torso.rotation.z=Math.sin(t*3.2)*.045;
 }else p.torso.rotation.z=Math.sin(t*1.6)*.018;
}
export function makeAnimal(species='wolf',seed=0){
 const g=new THREE.Group(),fur={
  wolf:[0x64716e,0x7b8277,0x555f64],deer:[0xb38b65,0x987451,0xa98062],
  goat:[0xe2d4b4,0xb6b09b,0xb3a18a],rabbit:[0xc3baa6,0xa9a69b,0xe0cbb1]
 }[species]||[0x7b8277];
 const c=fur[hash(seed)%fur.length],light=species==='wolf'?0xc1c4b7:0xe4d2b1;
 const length=species==='rabbit'?.72:1.42,bodyHeight=species==='rabbit'?.60:1.15;
 attach(g,orb(c,0,bodyHeight,0,length*.51,.45,length*.32),orb(c,length*.46,bodyHeight+.16,0,.39,.42,.35));
 attach(g,orb(light,length*.68,bodyHeight+.01,0,.37,.20,.27));
 for(const xx of [-.42,.46])for(const zz of [-.23,.23]){
  attach(g,orb(c,xx,bodyHeight*.47,zz,.125,bodyHeight*.53,.13));
 }
 for(const zz of [-.17,.17]){
  const ears=species==='rabbit'?.42:.23;
  attach(g,orb(c,length*.62,bodyHeight+.48,zz,.12,ears,.11));
 }
 attach(g,orb(0x20282a,length*.80,bodyHeight+.28,-.23,.045,.052,.04),
  orb(0x20282a,length*.80,bodyHeight+.28,.23,.045,.052,.04),
  orb(0x27282a,length*.92,bodyHeight+.04,0,.055,.055,.055));
 if(species==='goat'){
  attach(g,cone(0x9d8b66,length*.55,bodyHeight+.72,-.21,.13,.42),cone(0x9d8b66,length*.55,bodyHeight+.72,.21,.13,.42));
 }else if(species==='deer'){
  for(const z of [-.25,.25]){attach(g,column(0xb4a58d,length*.55,bodyHeight+.82,z,.055,.55));
   attach(g,column(0xb4a58d,length*.72,bodyHeight+1.04,z,.045,.30));}
 }
 const tail=orb(c,-length*.55,bodyHeight+.16,0,species==='wolf'?.43:.17,.17,.17);g.add(tail);
 g.userData.tail=tail;g.userData.species=species;
 if(species==='rabbit')g.scale.setScalar(.68);
 return g;
}
export function animateAnimal(g,t,seed=0){
 g.position.y=g.userData.wounded?.42:(.54+Math.abs(Math.sin(t*2.2+seed))*.06);
 g.userData.tail.rotation.z=Math.sin(t*2+seed)*.25;
}
function roundedBase(group,color,w,d,y=.09){attach(group,cube(color,0,y,0,w,.18,d));}
function supplyStack(group,seed=0){
 for(let i=0;i<3;i++){const block=cube(i===1?0xa9987e:0x8a765d,-2.0+(i%2)*.45,.24+i*.32,1.8,.44,.29,.65);block.rotation.y=i*.28;group.add(block);}
 attach(group,orb(0x9d9b89,2.0,.24,1.6,.50,.35,.45,gIco));
}
function progressMarker(group,percentage,color){
 const marker=new THREE.Group();marker.position.set(0,5.2,0);
 attach(marker,cube(0x20363a,0,0,0,3.25,.23,.25),cube(color,-1.6+3.2*percentage/200,.025,.17,3.2*percentage/100,.20,.27));
 group.add(marker);
}
export function makeBuilding(kind,faction,progress=1){
 const g=new THREE.Group(),stage=constructionStage(progress),done=stage==='complete',value=progressPercent(progress);
 const tint=faction==='openai'?0x3fbba7:0x9988df,brick=0xd8c3a0,beam=0x886a50,roof=0x986e57;
 const w=kind==='farm'?5:kind==='watchtower'?3.7:4.1,d=kind==='farm'?5:4.0;
 roundedBase(g,0x947d66,w+1.2,d+1.2);
 if(kind==='farm'){
  for(let i=-1;i<=1;i++){
   attach(g,cube(0x75583e,i*1.4,.19,0,1.10,.10,3.6));
   const cropRows=done?5:stage==='finishing'?3:stage==='shell'?2:stage==='frame'?1:0;
   for(let n=0;n<cropRows;n++)attach(g,orb(0x76a55f,i*1.4,.37,-1.5+n*.75,.28,.25,.25,gIco));
  }
  if(stage!=='foundation')for(const x of [-2.45,2.45])for(const z of [-2.45,2.45])attach(g,column(beam,x,1.0,z,.105,1.65));
  if(done)attach(g,cube(0xe6d0a1,0,2.03,-2.5,5,.22,.35));
 }else if(kind==='well'){
  const wellMat=0x9da49f, ringCount=stage==='foundation'?1:stage==='frame'?2:stage==='shell'?3:4;
  for(let i=0;i<ringCount;i++){
   const ring=piece(new THREE.TorusGeometry(1.05,.18,7,15),wellMat,0,.35+i*.35,0);
   ring.rotation.x=Math.PI/2;g.add(ring);
  }
  if(stage==='finishing'||done){
   const water=piece(new THREE.CylinderGeometry(.87,.87,.03,20),0x4991a2,0,1.27,0);g.add(water);
   for(const x of [-1.16,1.16])attach(g,column(beam,x,2.2,0,.12,1.85));
   attach(g,cube(roof,0,3.20,0,3.0,.24,1.8),column(beam,0,2.55,0,.12,2.2));
  }
 }else if(kind==='watchtower'){
  const height=stage==='foundation'?.65:stage==='frame'?2.35:stage==='shell'?3.8:5.4;
  for(const x of [-1.2,1.2])for(const z of [-1.2,1.2])attach(g,column(beam,x,height*.5,z,.12,height));
  if(stage!=='foundation')attach(g,cube(beam,0,height,0,3,.17,3));
  if(done){attach(g,cube(tint,0,5.6,0,3.8,.24,3.8));for(const x of [-1.7,1.7])attach(g,cube(beam,x,6.0,0,.15,.7,3.8));}
 }else{
  if(stage==='foundation'){attach(g,cube(brick,0,.38,0,w*.86,.35,d*.86));}
  if(stage==='frame'||stage==='shell'||stage==='finishing'||done){
   for(const x of [-w*.42,w*.42])for(const z of [-d*.42,d*.42])attach(g,column(beam,x,1.30,z,.13,2.25));
  }
  if(['shell','finishing','complete'].includes(stage)){
   const wallHeight=stage==='shell'?1.35:2.30;
   attach(g,cube(brick,0,.26+wallHeight*.5,-d*.42,w*.85,wallHeight,.20),
    cube(brick,-w*.42,.26+wallHeight*.5,0,.20,wallHeight,d*.78),
    cube(brick,w*.42,.26+wallHeight*.5,0,.20,wallHeight,d*.78));
   if(stage!=='shell'){attach(g,cube(brick,-1.30,1.38,d*.42,.82,2.15,.20),cube(brick,1.30,1.38,d*.42,.82,2.15,.20));}
   if(done){
    const roofMesh=piece(new THREE.ConeGeometry(Math.max(w,d)*.71,1.8,4),roof,0,3.37,0);
    roofMesh.rotation.y=Math.PI/4;g.add(roofMesh);
    attach(g,cube(tint,0,.65,d*.45,.69,.11,.11));
    if(kind==='lumberyard')for(let j=0;j<3;j++){const log=column(beam,2.6+j*.25,.25,1.65,.24,2.1);log.rotation.x=Math.PI/2;g.add(log);}
    if(kind==='store')attach(g,cube(0x9e7b4d,0,1.15,d*.48,1.30,1.80,.18));
   }
  }
 }
 if(!done){
  supplyStack(g);
  if(stage!=='foundation'){
   const up=stage==='frame'?1.9:stage==='shell'?2.6:3.5;
   for(const x of [-w*.56,w*.56]){
    attach(g,column(0xb79f79,x,up*.5,2.0,.065,up));
   }
   attach(g,cube(0xb79f79,0,up-.14,2.0,w*1.2,.12,.11));
  }
  progressMarker(g,value,tint);
 }else{
  // Finished buildings receive identifiable faction emblems.
  attach(g,cube(tint,w*.40,.47,-d*.44,.18,.55,.16));
 }
 return g;
}

/* Changes in these models come directly from resource quantities and active
   farmer allocations. A pile represents a BAND, not an individual item. */
export function makeResourceDepot(levels,faction='openai'){
 const group=new THREE.Group();
 const accent=faction==='openai'?0x3cc3a5:0xa99bef;
 const resourceEntries=[
  {key:'wood',x:-3.0,z:-1.2},
  {key:'stone',x:-1.0,z:-1.2},
  {key:'food',x:1.0,z:-1.2},
  {key:'water',x:3.0,z:-1.2}
 ];
 if(resourceEntries.every(item=>!Number(levels?.[item.key])))return group;
 // Natural ground-level stockpiles: no warehouse is rendered unless the
 // simulation has built its own real 'store' building.
 attach(group,cube(0x82755d,0,.055,0,8.8,.09,4.35));
 for(const item of resourceEntries){
  const n=Math.max(0,Math.min(6,Number(levels?.[item.key]||0)));
  if(!n)continue;
  const x=item.x,z=item.z;
  for(let i=0;i<n;i++){
   const xx=x+(i%2)*.50-.25,zz=z+Math.floor(i/2)*.65,level=i===0?.26:.28;
   if(item.key==='wood'){
    const log=piece(new THREE.CylinderGeometry(.18,.18,1.2,8),0x9f784b,xx,level,zz);
    log.rotation.z=Math.PI/2;group.add(log);
    attach(group,orb(0xb9966a,xx,level+.04,zz,.11,.15,.12));
   }else if(item.key==='stone'){
    attach(group,orb(i%2?0x87908d:0xa4aaa0,xx,level+.04,zz,.33,.28,.33,gIco));
   }else if(item.key==='food'){
    attach(group,cube(0xb69b6e,xx,.34,zz,.47,.50,.47));
    attach(group,orb(0x84a861,xx,.66,zz,.17,.10,.17,gIco));
   }else{
    const vessel=piece(gCylinder,0x658f9f,xx,.38,zz,.20,.55,.20);
    group.add(vessel);attach(group,orb(0x9bc6cc,xx,.67,zz,.18,.04,.18));
   }
  }
 }
 for(let i=0;i<4;i++)attach(group,cube(accent,-3+i*2,.35,2.17,.37,.14,.12));
 return group;
}
export function makeCultivationPatch(soil=88,workers=0){
 const g=new THREE.Group(),quality=Math.max(.08,Math.min(1,soil/100)),count=Math.max(0,Math.min(7,workers));
 if(!count)return g;
 attach(g,cube(0x6b523b,0,.06,0,8.0,.11,8.0));
 for(let row=0;row<4;row++){
  const x=-2.7+row*1.8;
  attach(g,cube(0x856346,x,.17,0,1.25,.17,7.3));
  for(let i=0;i<Math.ceil(count*1.5);i++){
   const z=-3.0+i*.73;
   const plant=orb(quality<.35?0xb8a363:0x589564,x,.33+quality*.35,z,.18,.20+quality*.20,.15,gIco);
   g.add(plant);
   if(quality>.65)attach(g,orb(0xb4ba74,x,.52+quality*.35,z,.085,.09,.10));
  }
 }
 // Only agricultural work brings crops to a visible field; it is not a farm building.
 return g;
}

/* Dispose of geometry created for an individual model after a visual update.
   The shared mesh primitives and cached materials must never be disposed here. */
const sharedGeometry=new Set([gSphere,gIco,gBox,gCylinder]);
export function disposeVisualModel(model){
 if(!model)return;
 model.traverse(o=>{
  if(o.geometry&&!sharedGeometry.has(o.geometry))o.geometry.dispose();
 });
}
