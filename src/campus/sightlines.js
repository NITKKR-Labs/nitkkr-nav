import {Box3, Sphere} from 'three';

// Only restrict the land visible from a low, wide-angle viewpoint. Open
// the horizon on climbs and zooms. Aerial tours see the full campus.
export function reachFor(camera,scale,unlimited=false) {
  const h=Math.max(0,camera.position.y-5);
  if(unlimited||h>25||!camera.isPerspectiveCamera)return Infinity;
  const magnification=Math.max(1,.535*camera.projectionMatrix.elements[5]);
  return scale*magnification+8*h*h;
}

// The shadow draw uses independent casters. Changing the colour list here
// can't cut distant shadows, affect movement, or disable a lamp or seat.
export function sightlines({buildings,things,trees,phone,quality,full=false}){
  const groups=[];
  const add=(object,type)=>{
    const box=new Box3().setFromObject(object);
    if(box.isEmpty())return;
    const bounds=box.getBoundingSphere(new Sphere());
    const edge=type==='building' ? 1.2 : box.max.y>10 ? .94 : type==='structure' ? .8 : .57;
    groups.push({object,bounds,edge});
  };
  for(const building of buildings.children)add(building,'building');
  for(const part of things.group.children){
    if(part.name==='Sports grounds'){
      // Each venue has its own bounds. The two bails are animated by the
      // cricket game and can leave their original positions.
      for(const venue of part.children)if(!venue.name.startsWith('Cricket bail'))add(venue,'structure');
    }else add(part,part.isMesh?'street':'structure');
  }
  const scale=phone?368:{low:392,medium:455,high:532,ultra:845}[quality];
  const view={full,scale,draw};
  function draw(camera,load=0){
    const limit=reachFor(camera,view.scale,view.full);
    trees.see(camera,limit,view.full?0:load);
    for(const {object,bounds,edge} of groups){
      object.visible=bounds.center.distanceToSquared(camera.position)<(limit*edge+bounds.radius)**2;
    }
  }
  return view;
}
