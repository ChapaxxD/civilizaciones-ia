import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import {OrbitControls} from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js';
import {BIOMES,ensureEcology} from './ecology.js';
import {bridgeSummary} from './contact.js';
import {ensureFauna} from './fauna.js';
import {makeCitizen,animateCitizen,makeAnimal,animateAnimal,makeTree,makeBush,makeRock,makeBuilding,makeResourceDepot,makeCultivationPatch,disposeVisualModel} from './visuals.js';
import {citizenActivity,timeOfDay,workMood,sceneWorkSites,sceneFacts,visualZone} from './visual-state.js';
const colors={openai:0x28b897,gemini:0x9286eb};
// Keep autonomous characters inside the walkable terrain during every animation frame.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const mat=(c,roughness=1)=>new THREE.MeshStandardMaterial({color:c,roughness});
const grass=mat(0x5f995e),ground=mat(0x4d6f52),wood=mat(0xa98157),roof=mat(0xdbb989),stone=mat(0x87918a),dark=mat(0x2e3e3d),leaf=mat(0x477f59),crop=mat(0xc9a452),waterMat=new THREE.MeshPhongMaterial({color:0x4596ab,transparent:true,opacity:.87,shininess:80});
function mesh(g,m,x=0,y=0,z=0,cast=true){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;return o;}
function box(w,h,d,m,x=0,y=0,z=0){return mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z);}
function cylinder(rt,rb,h,m,x=0,y=0,z=0,segments=8){return mesh(new THREE.CylinderGeometry(rt,rb,h,segments),m,x,y,z);}
// Art models are created separately from simulation logic.
const tree=(x,z,scale=1,seed=0)=>makeTree(x,z,scale,seed);
const rock=(x,z,scale=1)=>makeRock(x,z,scale);
export function initWorld(container,onPerson,onBuilding,onAnimal){
 const scene=new THREE.Scene();scene.background=new THREE.Color(0xa5c9cb);scene.fog=new THREE.Fog(0x91b5b9,165,325);
 const camera=new THREE.OrthographicCamera(-70,70,42,-42,.1,350);camera.position.set(62,85,98);camera.lookAt(0,0,0);
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(1.6,window.devicePixelRatio||1));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;container.appendChild(renderer.domElement);
 const skyLight=new THREE.HemisphereLight(0xd9ece2,0x426b5a,1.55);scene.add(skyLight);const sun=new THREE.DirectionalLight(0xffdfb8,1.85);sun.position.set(-25,65,36);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-65;sun.shadow.camera.right=65;sun.shadow.camera.top=65;sun.shadow.camera.bottom=-65;sun.shadow.bias=-.0003;scene.add(sun);
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.maxPolarAngle=Math.PI/2.28;controls.minPolarAngle=.38;controls.enablePan=true;controls.minZoom=.65;controls.maxZoom=4.8;controls.target.set(0,0,0);controls.update();
 const sea=box(192,.5,120,mat(0x446d78),0,-1.35,0);sea.receiveShadow=false;scene.add(sea);
 const river=box(14,.07,74,waterMat,0,-.05,0);scene.add(river);
 const cloudGroup=new THREE.Group();scene.add(cloudGroup);
 for(let i=0;i<8;i++){
  const cloud=new THREE.Group();cloud.position.set(-74+i*19,19+(i%3)*2,-34+(i%4)*20);
  for(let j=0;j<5;j++){
   const piece=mesh(new THREE.IcosahedronGeometry(1.9+(j%2)*.45,1),mat(0xe1ebe7),(j-2)*1.3,Math.sin(j*2.1)*.25,Math.cos(j)*.65,false);
   piece.scale.set(1.35,.52,.89);cloud.add(piece);
  }
  cloudGroup.add(cloud);
 }
 const rainPositions=new Float32Array(220*3);
 for(let i=0;i<220;i++){rainPositions[i*3]=-63+i*37%126;rainPositions[i*3+1]=3+i*13%13;rainPositions[i*3+2]=-34+i*19%68;}
 const rainGeo=new THREE.BufferGeometry();rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPositions,3));
 const rain=new THREE.Points(rainGeo,new THREE.PointsMaterial({color:0xc2e0e6,size:.17,transparent:true,opacity:.62,depthWrite:false}));
 scene.add(rain);rain.visible=false;
 for(let i=0;i<27;i++){
  const flow=box(.2,.009,1.0,mat(i%2?0x95c3cd:0xabcbd0),Math.sin(i*3)*4.8,.05,-34+i*2.55);
  flow.rotation.y=i*.15;flow.castShadow=false;scene.add(flow);
 }
 const bases=[];for(let side of [-1,1]){
  const x=side*36;const base=box(58,2.2,71,ground,x,-.8,0);scene.add(base);scene.add(box(57.9,.13,70.9,grass,x,.37,0));
  for(let i=0;i<26;i++){const bx=x+side*Math.sin(i*2.47)*18,bz=-27+(i*7.3%54);if(Math.abs(bx)>9)scene.add(makeBush(bx,bz,i+side));}
  const path=box(49,.03,2.1,mat(0xb6ad81),x,.46,0);scene.add(path);
  scene.add(box(3,.025,55,mat(0xa9a27b),side*15,.46,0));
  // No decorative forest beyond the discovered biomes: trees are now resource-backed.
  // All extractable rock outcrops belong to a specific ecosystem zone below.
  // Cultivation area, river bank, and a resource gathering zone.
  // Cultivated ground is drawn only if real farmers are assigned.
  scene.add(box(2,.05,60,mat(0x8cb7ae),side*7.5,.45,0));
  const flagpole=cylinder(.10,.10,5,wood,side*22,.7+2.5,-12);scene.add(flagpole);
  const flag=box(2,.9,.12,mat(side===-1?colors.openai:colors.gemini),side*22+1,5.05,-12);scene.add(flag);bases.push(base);
 }
 const ecologyVisuals=new Map();
 for(const id of ['openai','gemini']){
  const side=id==='openai'?-1:1;
  for(const zone of BIOMES){
   const group=new THREE.Group(),bx=side*zone.x,bz=zone.z;
   const n=zone.id==='valley'?9:zone.id==='river'?6:zone.id==='forest'?21:zone.id==='frontier'?15:zone.id==='hills'?2:zone.id==='lagoon'?7:0;
   for(let i=0;i<n;i++){
    const offset=zone.id==='valley'||zone.id==='river'?3.1:6;
    const px=side*clamp(zone.x+Math.sin(i*7.7)*offset+(zone.id==='valley'?6:0),9,62);
    const pz=clamp(bz+Math.cos(i*4.2)*6,-32,32);
    if(zone.id==='hills'){const stoneMesh=rock(px,pz,1.5+i*.3);stoneMesh.userData.mineral=true;group.add(stoneMesh);}
    else {const v=tree(px,pz,.63+(i%4)*.13,i+100);v.userData.woodland=true;group.add(v);}
   }
   const ores=zone.id==='hills'?16:zone.id==='frontier'?8:zone.id==='valley'?4:zone.id==='river'?3:2;
   for(let i=0;i<ores;i++){
    const rx=side*clamp(zone.x+Math.sin(i*2.9)*Math.min(5.5,zone.id==='valley'?4:8),10,61);
    const rz=clamp(zone.z+Math.cos(i*3.3)*5,-32,32);
    const stoneMesh=rock(rx,rz,zone.id==='hills'?1.2+i%3*.30:.45+(i%3)*.23);
    stoneMesh.userData.mineral=true;group.add(stoneMesh);
   }
   if(zone.id==='lagoon'){
    group.add(box(12,.07,11,mat(0x50a4ad),bx,.51,bz));
    for(let i=0;i<7;i++)group.add(makeBush(bx-5+i*1.7,bz-4+(i%3),i));
   }
   group.visible=zone.unlock===0;ecologyVisuals.set(id+':'+zone.id,group);scene.add(group);
  }
 }

 // Generate visible terrain only after the actual engine discovers a sector.
 // The preview can extend in either direction without a fixed visual border.
 function makeDiscoveredSector(zone,side,c){
  const g=new THREE.Group(),x=side*Math.abs(zone.x),z=zone.z;
  const earth={forest:0x456c4e,hills:0x7c8d7d,wetland:0x6f9c81,prairie:0x86aa75,badlands:0xb19b78,valley:0x7fa070,scarce:0x9b8e7a}[zone.kind]||0x78a07b;
  g.add(box(19,1.12,19,mat(earth),x,-.17,z));
  // A newly discovered sector is reachable along natural land. Draw a
  // narrow connector to the closest already-known region, never a road
  // or bridge claimed to have been constructed by citizens.
  const previous=(c.ecology?.zones||[]).filter(other=>other.discovered&&other.id!==zone.id);
  previous.sort((a,b)=>Math.hypot(a.x-zone.x,a.z-zone.z)-Math.hypot(b.x-zone.x,b.z-zone.z));
  const near=previous[0];
  if(near){
   const nx=side*Math.abs(near.x),nz=near.z;
   const dx=x-nx,dz=z-nz;
   const trail=mat(earth);
   if(Math.abs(dx)>1){
    const centerX=(x+nx)/2;
    g.add(box(Math.abs(dx)+4,.12,4.5,trail,centerX,.44,nz));
   }
   if(Math.abs(dz)>1){
    const centerZ=(z+nz)/2;
    g.add(box(4.5,.12,Math.abs(dz)+4,trail,x,.44,centerZ));
   }
  }
  const cover=box(18.9,.11,18.9,mat(earth),x,.46,z);g.add(cover);
  // Resource models are backed by stocks. Nothing grows on unknown sectors.
  const vegetation=zone.max.wood>0?Math.min(19,Math.max(0,Math.ceil(zone.max.wood/16))):0;
  for(let i=0;i<vegetation;i++){
   const vx=x+side*(Math.sin(i*13.7+zone.x)*7.3),vz=z+Math.cos(i*8.3+zone.z)*7;
   const treeModel=makeTree(vx,vz,.66+(i%3)*.16,i+zone.x+zone.z);
   treeModel.userData.woodland=true;g.add(treeModel);
  }
  const mineral=zone.max.stone>0?Math.min(15,Math.max(0,Math.ceil(zone.max.stone/26))):0;
  for(let i=0;i<mineral;i++){
   const rx=x+side*Math.sin(i*8.4+zone.x)*6.8,rz=z+Math.cos(i*4.3+zone.z)*6.9;
   const ore=makeRock(rx,rz,.6+(i%3)*.25);ore.userData.mineral=true;g.add(ore);
  }
  if(zone.max.water>110){
   const patch=box(5.4,.08,4.8,mat(0x4995a6),x,.53,z);
   patch.castShadow=false;g.add(patch);
  }
  // Pale ground patches have no extractable resources.
  for(let i=0;i<7;i++){
   const grassPatch=makeBush(x+side*Math.sin(i*6.7)*6,z+Math.cos(i*7.1)*6,i+zone.z);
   grassPatch.userData.woodland=true;g.add(grassPatch);
  }
  return g;
 }
 const bridge=new THREE.Group(),planks=[],rails=[];
 for(let i=0;i<11;i++){
  const plank=box(1.3,.40,4.5,wood,-6.5+i*1.3,.62,0);
  bridge.add(plank);planks.push(plank);
 }
 for(const z of [-2.25,2.25]){
  for(let i=0;i<5;i++){
   const post=box(.16,1.65,.18,wood,-6.2+i*3.1,1.65,z);
   bridge.add(post);rails.push(post);
  }
  const rail=box(14.2,.16,.2,wood,0,2.40,z);
  bridge.add(rail);rails.push(rail);
 }
 scene.add(bridge);bridge.visible=false;
 const structures=new THREE.Group(),villagers=new THREE.Group(),animalLayer=new THREE.Group(),economyLayer=new THREE.Group(),routeLayer=new THREE.Group();
 scene.add(structures,villagers,animalLayer,economyLayer,routeLayer);
 const structureCache=new Map(),siteInfo=new Map(),animalCache=new Map(),animalInfo=new Map(),economyCache=new Map();
 let showWorkRoutes=false;
 function clearGroup(group){while(group.children.length){const item=group.children[0];group.remove(item);item.traverse(o=>{
  if(o.geometry&&!o.userData.sharedGeometry)o.geometry.dispose();
  if(o.material&&!o.material.userData?.sharedMaterial){const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats)m.dispose();}
 });}}
 function refreshEconomy(c){
  const facts=sceneFacts(c);
  const side=c.side===-1?-1:1;
  const levels=['food','water','wood','stone'].map(k=>facts.resources[k].level).join(',');
  const cropWorkers=facts.fieldWorkers||0;
  const cultivationQuality=Math.round((c.ecology?.soil||88)/10);
  const signature=levels+'|'+cropWorkers+'|'+cultivationQuality;
  const old=economyCache.get(c.id);
  if(old?.signature===signature)return;
  if(old){economyLayer.remove(old.depot,old.field);disposeVisualModel(old.depot);disposeVisualModel(old.field);}
  const stockpile=makeResourceDepot(Object.fromEntries(Object.entries(facts.resources).map(([k,v])=>[k,v.level])),c.id);
  // Aggregate stockpile: exact quantities remain in the HUD.
  stockpile.position.set(side*22,.54,-14);
  const field=makeCultivationPatch(c.ecology?.soil||88,cropWorkers);
  field.position.set(side*22,.53,10);
  economyLayer.add(stockpile,field);
  economyCache.set(c.id,{signature,depot:stockpile,field});
 }
 function refreshRoutes(state){
  while(routeLayer.children.length){
   const old=routeLayer.children[0];routeLayer.remove(old);old.geometry?.dispose();old.material?.dispose();
  }
  if(!showWorkRoutes)return;
  for(const c of state.civilizations){
   const side=c.side===-1?-1:1;
   for(const site of sceneWorkSites(c).filter(v=>v.type==='activity'&&v.count>0)){
    // Dashed visual route reflects a labor assignment, not confirmed deliveries.
    const start=new THREE.Vector3(side*17.8,.62,2);
    const end=new THREE.Vector3(site.x,.62,site.z);
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([start,end]),
     new THREE.LineDashedMaterial({color:c.id==='openai'?0x3be1b5:0xb9a4ff,dashSize:1.0,gapSize:.65,transparent:true,opacity:.72}));
    line.computeLineDistances();routeLayer.add(line);
   }
  }
 }
 const markerLayer=document.createElement('div');markerLayer.className='scene-label-layer';
 markerLayer.setAttribute('aria-label','Ubicaciones de obras y trabajos visibles');
 container.appendChild(markerLayer);
 let markersEnabled=true,markerEntries=[];
 function populateMarkers(state){
  markerLayer.replaceChildren();markerEntries=[];
  for(const c of state.civilizations){
   for(const site of sceneWorkSites(c)){
    const label=document.createElement(site.type==='building'?'button':'div');
    label.className='scene-world-label '+(c.id==='openai'?'marker-openai':'marker-gemini')+' marker-'+site.type;
    if(site.type==='building'){label.type='button';label.title='Inspeccionar obra';label.addEventListener('click',()=>{
      const b=c.buildings[site.index];if(b&&onBuilding)onBuilding({c,b,index:site.index});
    });}
    const title=document.createElement('strong');title.textContent=site.text;
    const detail=document.createElement('span');detail.textContent=site.detail;
    label.append(title,detail);markerLayer.appendChild(label);
    markerEntries.push({element:label,site});
   }
  }
  markerLayer.hidden=!markersEnabled;
 }
 function placeMarkers(){
  if(!markersEnabled)return;
  const w=renderer.domElement.clientWidth,h=renderer.domElement.clientHeight;
  if(!w||!h)return;
  for(const {element,site} of markerEntries){
   const v=new THREE.Vector3(site.x,site.y,site.z).project(camera);
   const visible=v.z>=-1&&v.z<=1&&v.x>-1.02&&v.x<1.02&&v.y>-1.02&&v.y<1.02;
   element.hidden=!visible;
   if(!visible)continue;
   element.style.left=Math.round((v.x+1)*w*.5)+'px';
   element.style.top=Math.round((1-v.y)*h*.5)+'px';
  }
 }
 let entities=new Map(),personInfo=new Map(),t=0,disposed=false,weather='Templado';
 function sync(state){
   const crossing=bridgeSummary(state);
   bridge.visible=crossing.status==='building'||crossing.status==='complete';
   const visiblePlanks=Math.ceil(crossing.progress*planks.length);
   planks.forEach((p,i)=>p.visible=i<visiblePlanks);
   rails.forEach(p=>p.visible=crossing.status==='complete');
   weather=state.weather||'Templado';
   const phase=timeOfDay(state),night=phase==='night',storm=weather==='Tormenta',wet=weather==='Lluvioso'||storm;
   const overcast=wet||weather==='Nublado';
   const tone=night?0x2b4556:storm?0x607783:overcast?0x79929d:phase==='afternoon'?0xc9a782:0x91b5b9;
   scene.background.setHex(tone);scene.fog.color.setHex(tone);
   sun.intensity=night?.72:storm?.92:overcast?1.38:1.95;
   sun.color.setHex(night?0xa7c3d9:phase==='afternoon'?0xffd39d:0xffefd0);
   skyLight.intensity=night?1.0:overcast?1.3:1.62;
   rain.visible=wet;cloudGroup.visible=overcast;
   for(const c of state.civilizations){
    refreshEconomy(c);
    const eco=ensureEcology(c);
    for(const z of eco.zones){
     let group=ecologyVisuals.get(c.id+':'+z.id);
     if(!group&&z.procedural&&z.discovered){
      group=makeDiscoveredSector(z,c.side,c);
      ecologyVisuals.set(c.id+':'+z.id,group);scene.add(group);
     }
     if(group){
      group.visible=!!z.discovered;
      const visual=visualZone(c,z);
      const forestDensity=visual.wood;
      const vegetation=group.children.filter(node=>node.userData.woodland);
      vegetation.forEach((node,i)=>node.visible=i/Math.max(1,vegetation.length)<forestDensity);
      const mineral=group.children.filter(node=>node.userData.mineral);
      mineral.forEach((node,i)=>node.visible=i/Math.max(1,mineral.length)<visual.stone);
     }
    }
   }
   const alive=new Set();
   for(const c of state.civilizations)for(const a of ensureFauna(c,state.seed)){
    if(a.health<=0)continue;
    const zone=c.ecology?.zones?.find(z=>z.id===a.zone);
    if(a.status==='wild'&&!zone?.discovered)continue;
    const key=a.id;alive.add(key);animalInfo.set(key,{c,a});
    const before=animalCache.get(key);
    if(!before||before.species!==a.species){
     if(before){animalLayer.remove(before.model);disposeVisualModel(before.model);}
     const model=makeAnimal(a.species,a.id);model.position.set(c.side*Math.abs(a.x),.54,a.z);
     model.userData.animalId=key;animalLayer.add(model);
     animalCache.set(key,{model,species:a.species,phase:(animalCache.size%9)*.61});
    }
   }
   for(const [key,entry] of animalCache)if(!alive.has(key)){animalLayer.remove(entry.model);disposeVisualModel(entry.model);animalCache.delete(key);animalInfo.delete(key);}
   const knownStructures=new Set();
   for(const c of state.civilizations)c.buildings.forEach((b,index)=>{
    const key=c.id+':'+index,signature=b.kind+':'+Math.round((b.progress||0)*100);
    knownStructures.add(key);siteInfo.set(key,{c,b,index});
    const prior=structureCache.get(key);
    if(!prior||prior.signature!==signature){
     if(prior){structures.remove(prior.model);disposeVisualModel(prior.model);}
     const model=makeBuilding(b.kind,c.id,b.progress);
     model.position.set(b.x,.53,b.z);model.userData.buildingKey=key;structures.add(model);
     structureCache.set(key,{signature,model});
    }
   });
   for(const [key,entry] of structureCache)if(!knownStructures.has(key)){structures.remove(entry.model);disposeVisualModel(entry.model);structureCache.delete(key);siteInfo.delete(key);}
   const present=new Set();
   for(const c of state.civilizations)for(const p of c.people){present.add(p.id);personInfo.set(p.id,{c,p});const old=entities.get(p.id),role=p.age<16?'child':p.role,status=p.civicAction||'work';
    if(!old||old.role!==role||old.faction!==c.id||old.status!==status){
     if(old){villagers.remove(old.model);disposeVisualModel(old.model);}
     const model=makeCitizen(c.id,p);
     model.position.set(old?.model.position.x??p.x,.53,old?.model.position.z??p.z);
     model.userData.personId=p.id;villagers.add(model);
     entities.set(p.id,{model,tx:p.x,tz:p.z,next:0,role,faction:c.id,status,activity:null});
    }}
   for(const [id,v] of entities){if(!present.has(id)){villagers.remove(v.model);disposeVisualModel(v.model);entities.delete(id);personInfo.delete(id);}}
   populateMarkers(state);
   refreshRoutes(state);
 }
 // Roles and destinations use the real worker allocation and completed buildings.
 function destination(c,p){return citizenActivity(c,p);}
 function tick(dt){
  t+=dt;
  for(const [i,cloud] of cloudGroup.children.entries()){
   cloud.position.x+=dt*(.22+i*.014);
   if(cloud.position.x>85)cloud.position.x=-85;
  }
  if(rain.visible){
   const points=rainGeo.attributes.position;
   for(let i=0;i<220;i++){
    const y=points.getY(i)-dt*(weather==='Tormenta'?16:9);
    points.setY(i,y<.7?14+i%5:y);
   }
   points.needsUpdate=true;
  }
  for(const [key,entry] of animalCache){
   const entryInfo=animalInfo.get(key);if(!entryInfo)continue;
   const {a,c}=entryInfo,p=entry.model.position;
   const xx=c.side*Math.abs(a.x),zz=a.z,dx=xx-p.x,dz=zz-p.z,d=Math.hypot(dx,dz);
   if(d>.03){const step=Math.min(d,dt*((a.injured||a.health<55)?.28:a.state==='fleeing'?2.3:.8));p.x+=dx/d*step;p.z+=dz/d*step;entry.model.rotation.y=Math.atan2(dx,dz);}
   else entry.model.rotation.y=Math.sin(t*.27+entry.phase)*.24;
   const wounded=a.injured||a.health<55;
   entry.model.userData.wounded=wounded;
   entry.model.scale.setScalar(wounded?.76:a.age<150?.72:1);
   p.y=wounded?.42:.54;
   animateAnimal(entry.model,t,entry.phase);
  }
  for(const [id,v] of entities){
   const data=personInfo.get(id);if(!data)continue;
   const {c,p}=data,assignment=destination(c,p),side=c.id==='openai'?-1:1;
   const targetX=side*Math.abs(assignment.x);
   const targetZ=assignment.z;
   v.next-=dt;
   if(v.next<0||v.activity!==assignment.name){
    const wobble=()=>Math.random()*2.5-1.25;
    v.tx=targetX+wobble();
    v.tz=targetZ+wobble();
    v.next=3+Math.random()*4;v.activity=assignment.name;
   }
   const pos=v.model.position,dx=v.tx-pos.x,dz=v.tz-pos.z,length=Math.hypot(dx,dz);
   const moving=length>.29,atSite=Math.hypot(targetX-pos.x,targetZ-pos.z)<4.8;
   if(moving){
    const step=Math.min(length,dt*(1.25+(assignment.name==='explorer'?.65:0)));
    pos.x+=dx/length*step;pos.z+=dz/length*step;
    v.model.rotation.y=Math.atan2(dx,dz);
   }
   pos.y=.53+(moving?Math.abs(Math.sin(t*6+pos.x))*.06:0);
   animateCitizen(v.model,t,moving,!moving&&atSite&&workMood(p,assignment));
  }
 }
 function resize(){const {width,height}=container.getBoundingClientRect();if(!width||!height)return;renderer.setSize(width,height,false);const aspect=width/height,span=39;camera.left=-span*aspect;camera.right=span*aspect;camera.top=span;camera.bottom=-span;camera.updateProjectionMatrix();}
 const ro=new ResizeObserver(resize);ro.observe(container);resize();
 const raycaster=new THREE.Raycaster(),mouse=new THREE.Vector2();renderer.domElement.addEventListener('click',e=>{const bounds=renderer.domElement.getBoundingClientRect();mouse.set(((e.clientX-bounds.left)/bounds.width)*2-1,-((e.clientY-bounds.top)/bounds.height)*2+1);raycaster.setFromCamera(mouse,camera);const hits=raycaster.intersectObjects(villagers.children,true);if(hits.length){let obj=hits[0].object;while(obj&&!obj.userData.personId)obj=obj.parent;const id=obj?.userData.personId;if(id&&personInfo.has(id)){onPerson(personInfo.get(id));return;}}
 const hitsFauna=raycaster.intersectObjects(animalLayer.children,true);
 if(hitsFauna.length){
  let obj=hitsFauna[0].object;while(obj&&!obj.userData.animalId)obj=obj.parent;
  const animal=obj?.userData.animalId&&animalInfo.get(obj.userData.animalId);
  if(animal&&typeof onAnimal==='function'){onAnimal(animal);return;}
 }
 const sites=raycaster.intersectObjects(structures.children,true);
 if(sites.length){
  let obj=sites[0].object;
  while(obj&&!obj.userData.buildingKey)obj=obj.parent;
  const key=obj?.userData.buildingKey;
  if(key&&siteInfo.has(key)&&typeof onBuilding==='function')onBuilding(siteInfo.get(key));
 }
 });
 let prev=performance.now();function animate(now){if(disposed)return;requestAnimationFrame(animate);const dt=Math.min(.05,(now-prev)/1000);prev=now;tick(dt);controls.update();river.material.opacity=.82+Math.sin(t*.8)*.04;renderer.render(scene,camera);placeMarkers()}requestAnimationFrame(animate);
 function focusFrontier(id,state){
  const c=state?.civilizations?.find(c=>c.id===id);
  if(!c)return;
  const far=[...(c.ecology?.zones||[])].filter(z=>z.discovered).at(-1);
  if(!far)return;
  const x=(c.side===-1?-1:1)*Math.abs(far.x),z=far.z;
  controls.target.set(x,0,z);
  camera.position.set(x+42,57,z+70);
  camera.zoom=1.75;camera.updateProjectionMatrix();controls.update();
 }
 function focusCivilization(id){
  const target=id==='openai'?-37:id==='gemini'?37:0;
  controls.target.set(target,0,0);
  camera.position.set(target+62,85,98);
  camera.zoom=id==='all'?1.03:1.85;
  camera.updateProjectionMatrix();controls.update();
 }
 function zoomBy(factor){
  camera.zoom=clamp(camera.zoom*factor,.65,4.8);
  camera.updateProjectionMatrix();
 }
 function toggleWorkLabels(){
  markersEnabled=!markersEnabled;markerLayer.hidden=!markersEnabled;return markersEnabled;
 }
 function toggleRoutes(state){
  showWorkRoutes=!showWorkRoutes;refreshRoutes(state);return showWorkRoutes;
 }
 return {sync,focusCivilization,focusFrontier,zoomBy,toggleWorkLabels,toggleRoutes,dispose(){disposed=true;ro.disconnect();controls.dispose();rainGeo.dispose();clearGroup(routeLayer);
  for(const o of structureCache.values())disposeVisualModel(o.model);
  for(const o of animalCache.values())disposeVisualModel(o.model);
  for(const o of entities.values())disposeVisualModel(o.model);
  for(const o of economyCache.values()){disposeVisualModel(o.depot);disposeVisualModel(o.field);}
  renderer.dispose();markerLayer.remove();container.removeChild(renderer.domElement)}};
}
