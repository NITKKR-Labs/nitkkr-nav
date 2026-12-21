// Batting is animated in the same +Z-forward space as the exercise rig.
// Each key specifies the centre between the grips and the unit direction
// from the hands down the blade. Length is preserved between all keys.
const batKeys=[
  [0,   -.236,1.043, .029, -.194,-.929,-.324],
  [.14, -.252,1.132,-.018, -.222,-.442,-.869],
  [.28, -.291,1.222,-.048, -.217, .438,-.872],
  [.37, -.297,1.159, .046, -.519,-.291,-.805],
  [.44, -.253,1.082, .279, -.493,-.849,-.109],
  [.50, -.135,1.038, .431, -.281,-.869, .398],
  [.57, -.047,1.111, .532,  .017,-.462, .886],
  [.67,  .087,1.323, .524,  .376, .479, .794],
  [.8,   .168,1.476, .375,  .808, .568,-.138],
  [.9,  -.089,1.179, .356, -.044,-.853, .515],
  [.95, -.204,1.076, .166, -.217,-.976, .012],
  [1,   -.236,1.043, .029, -.194,-.929,-.324]
];
const length=.538;
function key(i,k,t){
  const a=batKeys[Math.max(0,i-1)][k],b=batKeys[i][k];
  const c=batKeys[i+1][k],d=batKeys[Math.min(i+2,batKeys.length-1)][k];
  return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
}
export function batFrame(phase,aim=0){
  const f=Math.min(1,Math.max(0,phase)),side=Math.min(1,Math.max(-1,aim));
  let i=0;
  while(i<batKeys.length-2&&batKeys[i+1][0]<f)i++;
  const t=(f-batKeys[i][0])/(batKeys[i+1][0]-batKeys[i][0]);
  const extent=Math.max(0,1-Math.abs(f-.5)/.22);
  const weight=extent*extent*(3-2*extent);
  const x=key(i,4,t)+.114*weight*side;
  const y=key(i,5,t)+.081*weight*side;
  const z=key(i,6,t);
  const n=1/Math.hypot(x,y,z);
  const dx=x*n,dy=y*n,dz=z*n;
  const ref=batKeys[5],sx=ref[4]+.114*side,sy=ref[5]+.081*side,sz=ref[6];
  const k=length/Math.hypot(sx,sy,sz);
  // Aim slightly changes both the reach of the hands and the blade angle.
  // Keep the contact point identical to that used for ball interception.
  const hitX=-.285+.13*side,hitY=.57+.081*side,hitZ=.645;
  const gripX=key(i,1,t)+weight*(hitX-ref[1]-sx*k);
  const gripY=key(i,2,t)+weight*(hitY-ref[2]-sy*k);
  const gripZ=key(i,3,t)+weight*(hitZ-ref[3]-sz*k);
  return {x:gripX+length*dx,y:gripY+length*dy,z:gripZ+length*dz,
    gripX,gripY,gripZ,dx,dy,dz,roll:.267*side*weight};
}
export const bowlerRelease=()=>({x:-.185,y:2.145,z:.112});
// Local centres between the fielders' cupped palms. The receiving side
// controls the ball until it reaches this point halfway through the pose.
const catches=Object.freeze({
  catch:Object.freeze({x:0,y:1.31,z:.564,phase:.5}),
  pickup:Object.freeze({x:0,y:.036,z:.534,phase:.5}),
});
export function fielderContact(kind){
  return kind==='catch'||kind==='pickup'?catches[kind]:null;
}
