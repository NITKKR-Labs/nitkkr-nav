// Two curved sides share one midrib. Coordinates on the face run from
// root to tip and across the vein, so the fold stays put as it sways.
function unit(x,y,z){
  const d=1/Math.hypot(x,y,z);
  return [x*d,y*d,z*d];
}

export function foldedLeaf(m,root,angle,lift,size,width,arch,tint,lite=false){
  const u=Math.cos(angle),v=Math.sin(angle);
  const out=size*Math.sqrt(Math.max(.02,1-lift*lift));
  const at=(t,s,curve)=>[
    root[0]+out*u*t-v*width*s,
    root[1]+lift*size*t+arch*curve,
    root[2]+out*v*t+u*width*s,
    s,t
  ];
  const a=at(0,0,0),b=at(1,0,.007);
  m.param=-1.5;m.colour=tint;
  const side=s=>unit(-lift*u-v*s,.84-Math.abs(lift)*.345,-lift*v+u*s);
  if(lite){
    m.face([a,at(.46,1,.75),b,at(.55,-1,.7)],side(.09),root);
    return;
  }
  m.face([a,at(.367,1,.62),at(.752,.74,.49),b],side(.29),root);
  m.face([a,b,at(.727,-.692,.38),at(.419,-.933,.54)],side(-.247),root);
}

// A stem with paired leaflets in four orientations. The enclosing face
// is tilted out from the supporting bush, never turned to the camera.
export function shoot(m,root,a,rise,size,colour,r,roll){
  const u=Math.cos(a),v=Math.sin(a),w=size*(.831+.297*r());
  const k=Math.sqrt(1-rise*rise);
  const c=roll===undefined?1:Math.cos(roll),b=roll===undefined?0:Math.sin(roll);
  const right=[-v*c-u*rise*b,k*b,u*c-v*rise*b];
  // On exposed stems the first painted leaf pair begins at the
  // attachment. Deeply planted shoots overlap the crown below them.
  const anchor=roll===undefined?.271:.123;
  const at=(i,j)=>{
    const t=size*(j-anchor),s=w*(i-.5);
    return [root[0]+t*k*u+right[0]*s,Math.max(.022,root[1]+t*rise+right[1]*s),root[2]+t*k*v+right[2]*s,i,j];
  };
  m.param=-1.75-Math.floor(r()*4)/16;m.colour=colour;
  m.face([at(0,0),at(0,1),at(1,1),at(1,0)],unit(u*rise*c+v*b,.617+.33*k,v*rise*c-u*b),root);
}

// A second tier follows the trimmed face. The edge can curl away from
// it by a few centimetres, without exposing a gap at the stem.
export function dress(m,face,tone,r){
  const [a,b,c,d]=face;
  const X=b[0]-a[0],Y=b[1]-a[1],Z=b[2]-a[2];
  const U=d[0]-a[0],V=d[1]-a[1],W=d[2]-a[2];
  const nx=Y*W-Z*V,ny=Z*U-X*W,nz=X*V-Y*U;
  const length=Math.hypot(nx,ny,nz);
  if(length<.004)return;
  const normal=[nx/length,ny/length,nz/length];
  // Shift and twist growth inside each face. Keeping the original
  // diagonals preserves which faces drop out in the distance. Reuse
  // the same six samples so adjoining beds keep their seeded layout.
  const horizontal=Math.min(1.684,.518/Math.hypot(X,Y,Z));
  const vertical=Math.min(1.822,.467/Math.hypot(U,V,W));
  const shift=.081*(r()-.5),tile=r()*4;
  const tilt=r()-.5,scale=r()-.5,roll=r()-.5,lean=r()-.5;
  const mirror=tile%1<.5;
  const at=(u,v)=>{
    const i=.5+horizontal*(u-.5)+shift;
    const j=.5+vertical*(v-.5);
    const h=.019+.036*v*(.5+(u?roll:lean));
    const p=k=>(1-j)*((1-i)*a[k]+i*b[k])+j*((1-i)*d[k]+i*c[k])+h*normal[k];
    const s=u+.59*(v-.46)*tilt+.21*(u-.5)*scale;
    const t=v-.45*(u-.5)*tilt+.16*(v-.5)*scale+.123*lean;
    return [p(0),Math.max(.034,p(1)),p(2),mirror?1-s:s,t];
  };
  m.colour=[tone[0]*(1+.39*lean),tone[1]*(1+.28*lean),tone[2]*(1-.26*lean)];
  m.param=-1.75-Math.floor(tile)/16;
  m.face([at(0,0),at(1,0),at(1,1),at(0,1)],normal,m.glow< -23?at(.5,.315):null);
}
