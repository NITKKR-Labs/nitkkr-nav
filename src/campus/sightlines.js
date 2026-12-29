import {Box3, Frustum, Matrix4, Sphere} from 'three';
import {detailCache} from './detail.js';

// Only restrict the land visible from a low, wide-angle viewpoint. Open
// the horizon on climbs and zooms. Aerial tours see the full campus.
export function reachFor(camera,scale,unlimited=false) {
  const h=Math.max(0,camera.position.y-5);
  if(unlimited||h>25||!camera.isPerspectiveCamera)return Infinity;
  const magnification=Math.max(1,.535*camera.projectionMatrix.elements[5]);
  return scale*magnification+8*h*h;
}

// Project a metre into the actual colour buffer. Temper the pixel budget
// so portrait screens, a temporary resolution drop or a 4K display don't
// rebuild the entire tree line. The longer lens still wins when zooming.
export function projectedScale(camera,height){
  if(!camera.isPerspectiveCamera||!(height>0))return 1;
  const lens=Math.max(.78,camera.projectionMatrix.elements[5]/2.04);
  const raster=Math.min(1.10,Math.max(.83,Math.sqrt(height/900)));
  return Math.max(.73,Math.min(2.65,raster*lens));
}

// The shadow draw uses independent casters. Changing the colour list here
// can't cut distant shadows, affect movement, or disable a lamp or seat.
export function sightlines({buildings,things,trees,phone,quality,full=false}){
  const groups=[];
  const frustum=new Frustum(),matrix=new Matrix4(),previous=new Matrix4(),cache=detailCache(phone);
  let lastLimit,lastFull;
  const add=(object,type)=>{
    const box=new Box3().setFromObject(object);
    if(box.isEmpty())return;
    const edge=type==='building' ? 1.2 : box.max.y>10 ? .94 : type==='structure' ? .8 : .57;
    // The banner at B1 can unfurl beyond its rest position. Include
    // wind displacement before testing the entire group as a unit.
    box.expandByScalar(object.name==='B1'?3.75:.29);
    const bounds=box.getBoundingSphere(new Sphere());
    groups.push({object,bounds,box,edge});
    cache.add(object);
  };
  for(const building of buildings.children)add(building,'building');
  for(const part of things.group.children){
    if(part.name==='Sports grounds'){
      // Each venue has its own bounds. The two bails are animated by the
      // cricket game and can leave their original positions.
      for(const venue of part.children)if(!venue.name.startsWith('Cricket bail'))add(venue,'structure');
    }else add(part,part.isMesh?'street':'structure');
  }
  const range={low:392,medium:455,high:532,ultra:845};
  const view={full,scale:phone?368:range[quality],draw,setLevel,begin:cache.begin,stats:cache.stats,invalidate:cache.invalidate};
  function setLevel(level){
    quality=level;
    // Promote visible fixtures without loading another 300 m of campus
    // behind them. Photo lenses and high views open the horizon separately.
  }
  function draw(camera,load=0,height=0){
    const limit=reachFor(camera,view.scale,view.full);
    const projection=projectedScale(camera,height);
    trees.see(camera,limit,view.full?0:load,projection);
    // Bounds are fixed at construction. A still camera can reuse the
    // whole group mask while foliage, flags and people keep animating.
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(limit!==lastLimit||view.full!==lastFull||!matrix.equals(previous)){
      previous.copy(matrix);
      lastLimit=limit;lastFull=view.full;
      frustum.setFromProjectionMatrix(matrix);
      for(const {object,bounds,box,edge} of groups){
        object.visible=view.full||bounds.center.distanceToSquared(camera.position)<(limit*edge+bounds.radius)**2&&
          frustum.intersectsBox(box);
      }
    }
    // Near-detail faces are at most 42 cm across. Limit their projected
    // diameter to about 1–2 pixels before switching to the full facade.
    const span=phone?167:quality==='ultra'?286:205;
    const pixels=span*Math.max(.79,projection*(1-.11*load));
    const detail=view.full||!camera.isPerspectiveCamera?Infinity:pixels;
    cache.update(camera,detail,view.full);
  }
  return view;
}
