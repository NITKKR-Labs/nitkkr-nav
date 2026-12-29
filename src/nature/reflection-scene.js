// Only the nearby bank, deck and buildings contribute opaque silhouettes.
// Reference their actual geometry, maps and light uniforms without changing
// the main view's visibility, layers or animation state.
import * as THREE from 'three';
import {retainDetail} from '../campus/detail.js';

function architecture(root,mirror,box,reach){
  if(!root)return;
  const area=box.clone().expandByScalar(reach),b=new THREE.Box3();
  root.updateWorldMatrix(true,true);
  root.traverse(part=>{
    if(!part.isMesh || part.isInstancedMesh || part.userData.waterSurface || part.geometry.hasAttribute('court'))return;
    const g=part.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    b.copy(g.boundingBox).applyMatrix4(part.matrixWorld);
    if(b.max.y<=box.min.y||!area.intersectsBox(b))return;
    const twin=new THREE.Mesh(g,part.material);
    retainDetail(twin);
    twin.name=part.name||part.parent.name;
    twin.matrixAutoUpdate=false;
    twin.matrix.copy(part.matrixWorld);
    twin.renderOrder=part.renderOrder;
    mirror.add(twin);
  });
}

// Trees in the reflection already use one card per branch cluster. Cull
// each tree to the cropped mirror, separately from walking-view LOD.
// A static list of spheres lets camera turns avoid matrix decomposition.
function crownBounds(mesh){
  const {aHead,position}=mesh.geometry.attributes;
  const radius=new THREE.Vector3(),p=new THREE.Vector3(),box=new THREE.Box3();
  for(let i=0;i<position.count;i++){
    radius.setScalar(aHead.getX(i)*1.38+.32);
    p.fromBufferAttribute(position,i);
    box.expandByPoint(p.sub(radius));
    box.expandByPoint(p.addScaledVector(radius,2));
  }
  return box.getBoundingSphere(new THREE.Sphere());
}

function visibleInstances(mesh,base){
  const source=mesh.instanceMatrix.array.slice();
  const colours=mesh.instanceColor?.array.slice();
  const spheres=[],visible=new Int32Array(mesh.count).fill(-1);
  const matrix=new THREE.Matrix4();
  for(let i=0;i<mesh.count;i++)
    spheres.push(base.clone().applyMatrix4(matrix.fromArray(source,i*16)));
  const buffer=mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled=false;
  return frustum=>{
    let count=0,dirty=false;
    for(let i=0;i<spheres.length;i++){
      if(!frustum.intersectsSphere(spheres[i]))continue;
      if(visible[count]!==i){
        for(let k=0;k<16;k++)buffer.array[count*16+k]=source[i*16+k];
        if(colours)for(let k=0;k<3;k++)mesh.instanceColor.array[count*3+k]=colours[i*3+k];
        visible[count]=i;
        dirty=true;
      }
      count++;
    }
    mesh.visible=count>0;
    mesh.count=count;
    if(dirty){
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0,count*16);
      buffer.needsUpdate=true;
      if(colours){
        mesh.instanceColor.clearUpdateRanges();
        mesh.instanceColor.addUpdateRange(0,count*3);
        mesh.instanceColor.needsUpdate=true;
      }
    }
  };
}

export function prepareReflection({mirror,box,buildings,street,sky,trees,small}){
  mirror.add(sky.mesh.clone());
  architecture(buildings,mirror,box,82);
  // The pool deck includes the ropes, diving platforms, flags and lamps.
  // The other sports pitches and their distant kit are outside this strip.
  architecture(street,mirror,box,25);
  const point=new THREE.Vector3(),reach=small?82:119;
  const grove=trees.reflection?.((x,z)=>box.distanceToPoint(point.set(x,0,z))<reach);
  const draw=grove?.children.map(mesh=>visibleInstances(mesh,crownBounds(mesh)))??[];
  const rocks=mirror.getObjectByName('Waterline stones');
  if(rocks)draw.push(visibleInstances(rocks,new THREE.Sphere(new THREE.Vector3(),1.2)));
  if(grove)mirror.add(grove);
  const last=new THREE.Matrix4();
  return ({frustum,projection})=>{
    if(last.equals(projection))return;
    last.copy(projection);
    for(const cull of draw)cull(frustum);
  };
}
