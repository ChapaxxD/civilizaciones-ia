/* Placement is constrained by actually discovered, non-overlapping land.
   No arbitrary 24-building civilization cap. Expansion needs exploration,
   workforce and enough materials; local regions do have finite capacity. */
export function constructionSite(c,zoneId=null){
 const zones=(c.ecology?.zones||[]).filter(z=>z.discovered&&(!zoneId||z.id===zoneId));
 if(!zones.length)return null;
 const side=c.side===-1?-1:1;
 for(const zone of zones){
  // Fixed area and spacings per discovered region, not an arbitrary
  // civilization-wide cap; every new explored region unlocks more sites.
  const offsets=[-7,-2,3,8];
  for(const dx of offsets)for(const dz of [-7,-2,3,8]){
   const x=side*Math.abs(zone.x+dx),z=zone.z+dz;
   const occupied=(c.buildings||[]).some(b=>Math.hypot(b.x-x,b.z-z)<4.2);
   if(!occupied)return {x,z,zone:zone.id};
  }
 }
 return null;
}
export function settlementCapacity(c){
 const zones=(c.ecology?.zones||[]).filter(z=>z.discovered);
 const available=zones.reduce((n,z)=>{
  const side=c.side===-1?-1:1;
  for(const dx of [-7,-2,3,8])for(const dz of [-7,-2,3,8]){
   const x=side*Math.abs(z.x+dx),zz=z.z+dz;
   if(!(c.buildings||[]).some(b=>Math.hypot(b.x-x,b.z-zz)<4.2))n++;
  }
  return n;
 },0);
 return {knownRegions:zones.length,remainingSites:available,
  possibleToExpand:!!c.people?.length,
  note:'La capacidad de construir depende de terrenos realmente descubiertos y espacio local, no de un máximo fijo de edificios.'};
}
