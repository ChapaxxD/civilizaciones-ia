import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import {OrbitControls} from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js';
import {BIOMES,ensureEcology} from './ecology.js';
const colors={openai:0x28b897,gemini:0x9286eb};
// Keep autonomous characters inside the walkable terrain during every animation frame.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const mat=(c,roughness=1)=>new THREE.MeshStandardMaterial({color:c,roughness});
const grass=mat(0x709d69),ground=mat(0x5b7154),wood=mat(0xa98157),roof=mat(0xdbb989),stone=mat(0x87918a),dark=mat(0x2e3e3d),leaf=mat(0x477f59),crop=mat(0xc9a452),waterMat=new THREE.MeshPhongMaterial({color:0x4596ab,transparent:true,opacity:.87,shininess:80});
function mesh(g,m,x=0,y=0,z=0,cast=true){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;return o;}
function box(w,h,d,m,x=0,y=0,z=0){return mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z);}
function cylinder(rt,rb,h,m,x=0,y=0,z=0,segments=8){return mesh(new THREE.CylinderGeometry(rt,rb,h,segments),m,x,y,z);}
function tree(x,z,scale=1){const g=new THREE.Group();g.position.set(x,1.15,z);g.add(cylinder(.23,.38,2.1*scale,wood,0,1*scale,0));for(let j=0;j<3;j++){const l=mesh(new THREE.ConeGeometry((1.6-j*.27)*scale,2.2*scale,7),leaf,0,(2+j*.65)*scale,0);g.add(l)}return g;}
function rock(x,z,s=1){let o=mesh(new THREE.DodecahedronGeometry(s,0),stone,x,1.1+s*.35,z);o.scale.y=.70;return o;}
function wolf(x,z){const g=new THREE.Group();g.position.set(x,.6,z);const fur=mat(0x6c7772),muzzle=mat(0x939b92);g.add(box(1.3,.72,.55,fur,0,.7,0),box(.58,.57,.53,muzzle,.7,.77,0),mesh(new THREE.ConeGeometry(.21,.42,4),fur,.82,1.21,-.2),mesh(new THREE.ConeGeometry(.21,.42,4),fur,.82,1.21,.2));for(const q of [-.44,.45])for(const z2 of [-.2,.2])g.add(box(.16,.65,.16,fur,q,.2,z2));g.add(box(.65,.16,.16,fur,-.91,.87,0));return g;}
function personMesh(color){const g=new THREE.Group();const skin=mat(0xd3a582);const shirt=mat(color);const pants=mat(0x34485c);const head=mesh(new THREE.SphereGeometry(.30,10,8),skin,0,1.85,0);const body=box(.66,.82,.40,shirt,0,1.2,0);const leg1=box(.22,.67,.26,pants,-.18,.48,0);const leg2=box(.22,.67,.26,pants,.18,.48,0);const arm1=box(.18,.72,.2,skin,-.48,1.18,0);const arm2=box(.18,.72,.2,skin,.48,1.18,0);g.add(head,body,leg1,leg2,arm1,arm2);g.userData.parts={leg1,leg2,arm1,arm2};g.traverse(o=>{if(o.isMesh)o.userData.personParent=g});return g;}
function building(kind,color,progress=1){const group=new THREE.Group();const faction=mat(color);const completed=progress>=1;const scale=Math.max(.15,progress);group.scale.set(1,scale,1);
 if(kind==='house'){group.add(box(3,2.9,2.8,roof,0,2.5,0),box(3.6,.28,3.5,faction,0,4.12,0),box(.75,1.4,.16,dark,0,1.7,1.49));}
 else if(kind==='farm'){group.add(box(4,.2,4.6,mat(0x806348),0,1.22,0));for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){group.add(cylinder(.1,.15,.65,crop,i*1.1,1.65,j*1.3,6))};group.add(box(3,.24,.2,wood,0,1.25,-2.45));}
 else if(kind==='well'){group.add(cylinder(1.15,1.15,1.1,stone,0,1.6,0,12));group.add(cylinder(.85,.85,.05,waterMat,0,2.2,0,12));group.add(box(2.8,.2,1.4,roof,0,3.55,0),box(.18,1.7,.18,wood,-1.2,2.75,0),box(.18,1.7,.18,wood,1.2,2.75,0));}
 else if(kind==='lumberyard'){group.add(box(4,2.6,3.7,wood,0,2.4,0),box(4.5,.35,4.1,faction,0,3.9,0));for(let i=0;i<3;i++){const log=cylinder(.36,.36,2.5,wood,-2.6+i*.72,1.55,2.7,9);log.rotation.x=Math.PI/2;group.add(log)}}
 else if(kind==='watchtower'){group.add(box(2.2,5.7,2.2,wood,0,3.8,0),box(3.6,.48,3.6,faction,0,6.9,0));}
 else {group.add(box(4,3.2,3.7,stone,0,2.8,0),box(4.5,.4,4.2,faction,0,4.7,0));}
 if(!completed){const scaffold=box(4,.09,4,mat(0xdac19b),0,1.1,0);group.add(scaffold);}
 return group;
}
export function initWorld(container,onPerson){
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x101d25);scene.fog=new THREE.Fog(0x101d25,130,245);
 const camera=new THREE.OrthographicCamera(-70,70,42,-42,.1,350);camera.position.set(62,85,98);camera.lookAt(0,0,0);
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;container.appendChild(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0xcfe9ff,0x53665c,2.4));const sun=new THREE.DirectionalLight(0xffeac0,2.5);sun.position.set(-25,65,36);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-65;sun.shadow.camera.right=65;sun.shadow.camera.top=65;sun.shadow.camera.bottom=-65;sun.shadow.bias=-.0003;scene.add(sun);
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.maxPolarAngle=Math.PI/2.6;controls.minPolarAngle=.40;controls.enablePan=true;controls.minZoom=.64;controls.maxZoom=3.3;controls.target.set(0,0,0);controls.update();
 const sea=box(192,.5,120,mat(0x28586a),0,-1.35,0);sea.receiveShadow=false;scene.add(sea);
 const river=box(14,.07,74,waterMat,0,-.05,0);scene.add(river);
 const bases=[];for(let side of [-1,1]){
  const x=side*36;const base=box(58,2.2,71,ground,x,-.8,0);scene.add(base);scene.add(box(57.9,.13,70.9,grass,x,.37,0));
  const path=box(49,.03,2.1,mat(0xb6ad81),x,.46,0);scene.add(path);
  scene.add(box(3,.025,55,mat(0xa9a27b),side*15,.46,0));
  for(let i=0;i<22;i++){let z=-30+(i%11)*6,xp=x+side*(i<11?22:-22);if(Math.abs(z)<3)continue;scene.add(tree(xp,z,.7+(i%3)*.15));}
  for(let i=0;i<7;i++)scene.add(rock(x+side*(14+i%2*3),13+i%3*5,.5+i%2*.25));
  // Cultivation area, river bank, and a resource gathering zone.
  scene.add(box(6,.08,8,mat(0x866e50),side*22, .49,10));
  scene.add(box(2,.05,60,mat(0x8cb7ae),side*7.5,.45,0));
  const flagpole=cylinder(.10,.10,5,wood,side*22,.7+2.5,-12);scene.add(flagpole);
  const flag=box(2,.9,.12,mat(side===-1?colors.openai:colors.gemini),side*22+1,5.05,-12);scene.add(flag);bases.push(base);
 }
 const ecologyVisuals=new Map(),wildlife=[];
 for(const id of ['openai','gemini']){
  const side=id==='openai'?-1:1;
  for(const zone of BIOMES){
   const group=new THREE.Group(),bx=side*zone.x,bz=zone.z;
   const n=zone.id==='forest'?20:zone.id==='frontier'?12:zone.id==='hills'?2:zone.id==='lagoon'?4:0;
   for(let i=0;i<n;i++){
    const px=bx+side*(Math.sin(i*7.7)*6),pz=bz+Math.cos(i*4.2)*7;
    if(zone.id==='hills')group.add(rock(px,pz,1.8+i*.3));
    else {const vegetation=tree(px,pz,.63+(i%4)*.13);vegetation.userData.woodland=true;group.add(vegetation);}
   }
   if(zone.id==='hills')for(let i=0;i<14;i++)group.add(rock(bx+side*(Math.sin(i*2.9)*8),bz+Math.cos(i*3.3)*8,1+(i%3)*.38));
   if(zone.id==='lagoon')group.add(box(12,.07,11,mat(0x50a4ad),bx,.51,bz));
   if(zone.id==='forest'||zone.id==='frontier'){
    const predators=zone.id==='forest'?2:3;
    for(let i=0;i<predators;i++){
     const p=wolf(bx+side*(i*2.6-2),bz+5+i*2);group.add(p);wildlife.push({model:p,baseX:p.position.x,baseZ:p.position.z,index:i,zone:id+':'+zone.id});
    }
   }
   group.visible=zone.unlock===0;
   ecologyVisuals.set(id+':'+zone.id,group);scene.add(group);
  }
 }
 const bridge=new THREE.Group();for(let i=0;i<11;i++)bridge.add(box(1.3,.4,4.5,wood,-6.5+i*1.3,.62,0));for(const z of [-2.25,2.25]){for(let i=0;i<5;i++){bridge.add(box(.16,1.65,.18,wood,-6.2+i*3.1,1.65,z));}bridge.add(box(14.2,.16,.2,wood,0,2.40,z));}scene.add(bridge);bridge.visible=false;
 const structures=new THREE.Group(),villagers=new THREE.Group();scene.add(structures,villagers);
 let entities=new Map(),personInfo=new Map(),t=0,disposed=false;
 function sync(state){
   bridge.visible=(state.mode==='manual'?state.day+1:state.day)>=state.contactDay;
   for(const c of state.civilizations){
    const eco=ensureEcology(c);
    for(const z of eco.zones){
     const group=ecologyVisuals.get(c.id+':'+z.id);
     if(group){
      group.visible=!!z.discovered;
      const forestDensity=Math.max(0,Math.min(1,z.stock.wood/Math.max(1,z.max.wood)));
      const vegetation=group.children.filter(node=>node.userData.woodland);
      vegetation.forEach((node,i)=>node.visible=i/Math.max(1,vegetation.length)<forestDensity);
     }
    }
   }
   while(structures.children.length)structures.remove(structures.children[0]);
   for(const c of state.civilizations){for(const b of c.buildings){let o=building(b.kind,colors[c.id],b.progress);o.position.set(b.x,.51,b.z);structures.add(o)}}
   const present=new Set();
   for(const c of state.civilizations)for(const p of c.people){present.add(p.id);personInfo.set(p.id,{c,p});if(!entities.has(p.id)){const model=personMesh(colors[c.id]);model.position.set(p.x,.53,p.z);model.userData.personId=p.id;villagers.add(model);entities.set(p.id,{model,tx:p.x,tz:p.z,next:0});}}
   for(const [id,v] of entities){if(!present.has(id)){villagers.remove(v.model);entities.delete(id);personInfo.delete(id);}}
 }
 const targets={farmer:{x:22,z:10},water:{x:9,z:-12},wood:{x:43,z:-19},stone:{x:53,z:20},builder:{x:19,z:0},explorer:{x:42,z:-19}};
 function destination(c,p){
  if(p.civicAction==='protest')return {x:21,z:-12};
  if(p.civicAction==='refuse')return {x:17,z:6};
  if(p.role==='child')return {x:18,z:2};
  if(p.role==='explorer'){
   const z=ensureEcology(c).zones.find(x=>!x.discovered)||ensureEcology(c).zones.at(-1);
   return {x:z.x,z:z.z};
  }
  if(p.role==='wood'&&!ensureEcology(c).zones.find(z=>z.id==='forest')?.discovered)return {x:30,z:-20};
  if(p.role==='stone'&&!ensureEcology(c).zones.find(z=>z.id==='hills')?.discovered)return {x:25,z:17};
  return targets[p.role]||targets.explorer;
 }
 function tick(dt){t+=dt;
  for(const a of wildlife){if(!ecologyVisuals.get(a.zone)?.visible)continue;a.model.position.x=a.baseX+Math.sin(t*.45+a.index)*1.1;a.model.position.z=a.baseZ+Math.cos(t*.47+a.index)*.8;a.model.rotation.y=Math.sin(t*.45+a.index)*.65;}
for(const [id,v] of entities){const data=personInfo.get(id);if(!data)continue;const {c,p}=data;v.next-=dt;
  if(v.next<0){const dest=destination(c,p);const oscillation=()=>Math.random()*4-2;v.tx=clamp(c.side*Math.abs(dest.x)+oscillation(),c.side===-1?-63:8,c.side===-1?-8:63);v.tz=clamp(dest.z+oscillation()*2,-32,32);v.next=2+Math.random()*5;}
  const pos=v.model.position;const dx=v.tx-pos.x,dz=v.tz-pos.z,length=Math.hypot(dx,dz);const moving=length>.25;
  if(moving){const step=Math.min(length,dt*(1.1+(p.role==='explorer'?.45:0)));pos.x+=dx/length*step;pos.z+=dz/length*step;v.model.rotation.y=Math.atan2(dx,dz);}
  pos.y=.53+(moving?Math.abs(Math.sin(t*6+pos.x))*0.07:0);
  const parts=v.model.userData.parts;const phase=Math.sin(t*7+pos.x);
  parts.leg1.rotation.x=moving?phase*.55:0;parts.leg2.rotation.x=moving?-phase*.55:0;parts.arm1.rotation.x=moving?-phase*.45:0;parts.arm2.rotation.x=moving?phase*.45:0;
 }}
 function resize(){const {width,height}=container.getBoundingClientRect();if(!width||!height)return;renderer.setSize(width,height,false);const aspect=width/height,span=39;camera.left=-span*aspect;camera.right=span*aspect;camera.top=span;camera.bottom=-span;camera.updateProjectionMatrix();}
 const ro=new ResizeObserver(resize);ro.observe(container);resize();
 const raycaster=new THREE.Raycaster(),mouse=new THREE.Vector2();renderer.domElement.addEventListener('click',e=>{const bounds=renderer.domElement.getBoundingClientRect();mouse.set(((e.clientX-bounds.left)/bounds.width)*2-1,-((e.clientY-bounds.top)/bounds.height)*2+1);raycaster.setFromCamera(mouse,camera);const hits=raycaster.intersectObjects(villagers.children,true);if(hits.length){let obj=hits[0].object;while(obj&&!obj.userData.personId)obj=obj.parent;const id=obj?.userData.personId;if(id&&personInfo.has(id))onPerson(personInfo.get(id));}});
 let prev=performance.now();function animate(now){if(disposed)return;requestAnimationFrame(animate);const dt=Math.min(.05,(now-prev)/1000);prev=now;tick(dt);controls.update();river.material.opacity=.82+Math.sin(t*.8)*.04;renderer.render(scene,camera)}requestAnimationFrame(animate);
 return {sync,dispose(){disposed=true;ro.disconnect();controls.dispose();renderer.dispose();container.removeChild(renderer.domElement)}};
}
