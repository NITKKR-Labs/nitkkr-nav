import {CatmullRomCurve3,Vector3} from 'three';
import {smoothstep} from 'three/src/math/MathUtils.js';

const tau=2*Math.PI;
const rings=new Map();
function ring(n){
  if(!rings.has(n)){
    const values=Array.from({length:n+1},(_,i)=>{
      const theta=tau*i/n;
      return {theta,c:Math.cos(theta),s:Math.sin(theta)};
    });
    rings.set(n,values);
  }
  return rings.get(n);
}

// Sample only the sections we draw. Parallel transport keeps a continuous
// bark seam round an elbow without resampling the curve for arc length.
export function woodWriter(pos,nor,bark,idx){
  const points=Array.from({length:15},()=>new Vector3());
  const tangent=new Vector3(),side=new Vector3(),across=new Vector3(),n=new Vector3();
  const next=new Vector3(),around=new Vector3(),along=new Vector3();
  return function append(tube,rows,phase,o,broad){
    const curve=tube.curve??new CatmullRomCurve3(tube.pts);
    const root=!!tube.root,royal=o.name==='palm',sides=tube.sides,stride=sides+1;
    const shape=ring(sides),first=pos.length/3;
    const gum=o.name==='eucalyptus'||o.name==='eucalyptusFar';
    // Each tube uses a whole turn across the grain. As limbs narrow,
    // shorten the bark repeat along them too, without opening the seam.
    const repeat=root?1:Math.min(3.7,Math.max(1,.304/tube.r0));
    for(let j=0;j<=rows;j++){
      // Spend two rings near the forest floor to round the trunk flare.
      const t=j/rows;
      curve.getPoint(root&&gum&&rows>5?t+.033*Math.sin(2*t*tau):t,points[j]);
    }
    // Overlap the leader and the trunk through a pair of nested rings.
    // The first hides inside the bole. The second surrounds its open top.
    // All later points stay on the curve carrying the lateral branches.
    if(tube.leader){
      tube.leader.getPoint(.794,points[0]);
      tube.leader.getPoint(1,points[1]);
    }
    const collarRadius=tube.stem?o.girth*(1-.191*tube.joint-.476*smoothstep(tube.joint,.64,1)):0;
    const grainStart=tube.stem?points[0].y+.26:0;
    let length=0;
    for(let j=0;j<=rows;j++){
      const t=j/rows,p=points[j];
      tangent.subVectors(points[Math.min(rows,j+1)],points[Math.max(0,j-1)]).normalize();
      // A sparse branch may turn nearly horizontal by its next ring.
      // Keep the collar square to the trunk at this shared point.
      if(tube.leader&&j===1)tube.leader.getTangent(1,tangent);
      if(j===0||Math.abs(tangent.dot(side))>.997){
        if(Math.abs(tangent.x)<.83)side.set(1,0,0);
        else side.set(0,0,1);
      }
      across.crossVectors(tangent,side).normalize();
      side.crossVectors(across,tangent);
      if(j)length+=points[j-1].distanceTo(p);
      const foot=1-smoothstep(p.y,-.12,.19+o.girth*1.74);
      const crown=smoothstep(t,.64,1);
      const fork=root&&broad;
      const base=fork?tube.r0*(1-.191*t-.476*crown):
        tube.r0+(tube.r1-tube.r0)*t;
      const girth=!root&&broad?base*(1.-.396*t):base;
      for(let i=0;i<=sides;i++){
        const {c,s,theta:a}=shape[i];
        let r=girth;
        if(root&&royal){
          const rootBand=Math.max(0,1-t*3.3);
          r=o.girth*(.89+.37*rootBand*rootBand+.1*Math.sin(t*4.4)-
            .19*smoothstep(t,.77,.94)+.012*Math.sin(a*3+phase+t*8));
        }else if(root&&o.name==='round'){
          // The clipped ornamental row has a smaller root collar than the
          // old avenue trees. Its trunk fits inside the narrow planted strip.
          r*=.922+.076*smoothstep(t,.16,.74)+.024*Math.sin(a*3+phase+t*4);
        }else if(root){
          // Shallow ridges gather into a few broad buttresses at soil level.
          const rib=.5+.5*Math.sin(a*4+phase+.32*p.y);
          const flute=.5+.5*Math.cos(5*a-1.62*phase-.47*p.y);
          const swell=fork?.16:gum?.19:.084;
          r*=1+.051*Math.sin(a*3+t*4.3+phase)+.032*Math.sin(a*5+phase-t*2.5)
            +foot*foot*(swell+(fork?.692:gum?.566:.245)*rib*rib)
            +.058*foot*Math.sin(a*2+phase+.28*t)
            +(fork?.136:0)*flute*flute*(.59+foot-.35*crown);
        }else if(broad){
          // Broad collars and thinner distal wood keep junctions continuous.
          const collar=1-smoothstep(t,.07,.36);
          r*=1+collar*(.261+.122*Math.cos(2*a+phase))+.066*Math.sin(3*a+phase+4*t)
            +.044*Math.sin(13*t+phase)-.168*smoothstep(t,.8,1);
          if(tube.leader&&j<=1)r=o.girth*(j===0?.453:.506)*(1+.037*Math.cos(3*a+phase));
          else if(j===0)r=tube.stem?Math.min(collarRadius*.68,tube.r0*.81):tube.r0*.37;
        }
        n.copy(side).multiplyScalar(c).addScaledVector(across,s);
        pos.push(p.x+n.x*r,p.y+n.y*r,p.z+n.z*r);
        nor.push(n.x,n.y,n.z);
        bark.push(i/sides,grainStart+length*repeat);
      }
    }
    if(root||broad){
      // The base is fluted. Its changing slope matters especially under
      // limewash, where relying on a cylinder's normal loses the relief.
      for(let j=0;j<=rows;j++){
        const head=first+j*stride;
        for(let i=0;i<=sides;i++){
          const center=head+i;
          around.fromArray(pos,3*(head+(i+1)%sides)).sub(next.fromArray(pos,3*(head+(i+sides-1)%sides)));
          along.fromArray(pos,3*(j===rows?center:center+stride)).sub(next.fromArray(pos,3*(j?center-stride:center)));
          n.crossVectors(around,along).normalize();
          // Blend the surface direction out of the parent trunk across
          // the collar. The two tubes carry the same light at the join.
          if(tube.stem&&j<=rows*.31){
            next.fromArray(pos,center*3).sub(points[0]);
            next.addScaledVector(tube.stem,-next.dot(tube.stem));
            const fade=1-smoothstep(next.length()/collarRadius,.84,1.79);
            next.normalize().addScaledVector(tube.stem,.135).normalize();
            n.lerp(next,fade*(1-smoothstep(j/rows,.105,.331))).normalize();
          }
          n.toArray(nor,center*3);
        }
      }
    }
    if(!root&&tube.r1>.013){
      // A short exposed stub needs a cap when the view is above a fork.
      const end=first+stride*rows;
      for(let i=1;i<sides-1;i++)idx.push(end,end+i,end+i+1);
    }
    // Winding must match the outer normals. The reverse order exposes the
    // inside of the trunk and clips holes around its foot and branch forks.
    for(let j=0;j<rows;j++){
      for(let i=0;i<sides;i++){
        const a=first+j*stride+i,b=a+stride;
        idx.push(a,a+1,b,a+1,b+1,b);
      }
    }
  };
}
