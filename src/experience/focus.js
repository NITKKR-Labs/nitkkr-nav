import {Matrix4,Vector3} from 'three';

// Use the uploaded head poses directly. Distance is measured along the optical
// axis, not the length of the off-axis sightline. No skeleton or pixel readback.
export function eyeTargets(batches,rig,poseRows){
  const instance=new Matrix4(),head=new Matrix4(),left=new Vector3(),right=new Vector3();
  return (camera,targets)=>{
    let count=0;
    const slots=targets.length/4;
    for(const {mesh} of batches){
      if(!mesh.visible)continue;
      const traits=mesh.geometry.getAttribute('aTraits');
      for(let i=0;i<mesh.count;i++){
        if((traits.getY(i)&320)!==0)continue; // cutaway head in a first person seat or ride
        const row=traits.getW(i);
        mesh.getMatrixAt(i,instance);
        head.fromArray(poseRows[row],rig.index.Head*16).premultiply(instance)
          .premultiply(mesh.matrixWorld).premultiply(camera.matrixWorldInverse);
        left.set(-.046,1.706,.096).applyMatrix4(head);
        right.set(.046,1.706,.096).applyMatrix4(head);
        const front=left.z>right.z?left:right;
        // When the player faces away the eyes are behind the head. Track
        // the visible hair at eye level instead of a stranger down the road.
        const facing=head.elements[10];
        if(facing<-.18)front.set(0,1.708,-.145).applyMatrix4(head);
        const z=-front.z;
        if(z<.35||z>25)continue;
        front.applyMatrix4(camera.projectionMatrix);
        if(Math.abs(front.x)>.975||Math.abs(front.y)>.985)continue;
        // Prefer the principal subject over a pedestrian at the frame edge.
        const score=front.x*front.x+.68*front.y*front.y+.019*z;
        let slot=count;
        while(slot>0&&targets[(slot-1)*4+3]>score)slot--;
        if(slot>=slots)continue;
        if(slot<count)targets.copyWithin((slot+1)*4,slot*4,count*4);
        const j=slot*4;
        targets[j]=.5+.5*front.x;targets[j+1]=.5+.5*front.y;targets[j+2]=z;targets[j+3]=score;
        count=Math.min(slots,count+1);
      }
    }
    return count;
  };
}
