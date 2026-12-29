import * as T from 'three';
import {COMMON} from '../lib/glsl.js';

const point=new T.Vector3(), size=new T.Vector3(), facing=new T.Quaternion();
const angles=new T.Euler(), matrix=new T.Matrix4(), tint=new T.Color();
export const AQUA=0x34f4d0, SUN=0xffc356, VERMILION=0xff5b4a, WHITE=0xfff9e4;

export function batch(root,field,geometry,limit,name,pavement=false){
  // The in-world wayfinding marks are self-lit like the campus's other signage.
  const material=new T.ShaderMaterial({
    name,glslVersion:T.GLSL3,
    uniforms:{uEye:field.uniforms.uEye},
    vertexShader:`
      out vec3 vTint;
      void main(){
        vTint=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float uEye;
      in vec3 vTint;
      layout(location=0) out vec4 outC;
      void main(){outC=vec4(vTint*1.88/max(0.15,uEye),0.39);}`,
    // Court surfaces use a five-pixel slope bias. Paint the lane arrows and
    // field markers on top, without lifting the geometry above running feet.
    polygonOffset:pavement,polygonOffsetFactor:-6,polygonOffsetUnits:-24,
    side:T.DoubleSide,
  });
  const mesh=new T.InstancedMesh(geometry,material,limit);
  mesh.name=name;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.setColorAt(0,tint);
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.count=0;
  root.add(mesh);
  function place(x,y,z,sx,sy,sz,yaw,color,roll=0,pitch=0){
    if(mesh.count>=limit)return;
    facing.setFromEuler(angles.set(pitch,yaw,roll,'YXZ'));
    const i=mesh.count++;
    mesh.setMatrixAt(i,matrix.compose(point.set(x,y,z),facing,size.set(sx,sy,sz)));
    mesh.setColorAt(i,tint.set(color));
  }
  function flush(){
    mesh.visible=mesh.count>0;
    if(mesh.visible)mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
  }
  function dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();mesh.dispose();}
  return {place,flush,reset:()=>{mesh.count=0;},dispose};
}

export function chevron(batch,x,y,z,yaw,width,color) {
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  for(const sign of [-1,1]){
    const right=sign*0.225*width, back=-0.19*width;
    batch.place(x+right*cos+back*sin,y,z-right*sin+back*cos,width*0.13,0.019,width*0.65,yaw-sign*0.865,color);
  }
}

export function celebration(root,field,reduced){
  const sparks=batch(root,field,new T.BoxGeometry(),48,'Streamers');
  const palette=[AQUA,SUN,VERMILION,WHITE,0x7caaee,0xec65bc];
  const pieces=[];
  let t=2;
  function start(x,y,z){
    if(reduced?.())return;
    t=0;pieces.length=0;
    for(let k=0;k<46;k++){
      const a=Math.random()*Math.PI*2, speed=1.3+Math.random()*2.2;
      pieces.push({x,y,z,vx:speed*Math.cos(a),vz:speed*Math.sin(a),vy:1.3+Math.random()*2.55,
        angle:a,color:palette[k%palette.length]});
    }
  }
  function update(dt){
    if(t>1.1)return;
    if(reduced?.()){t=2;sparks.reset();sparks.flush();return;}
    t+=dt;
    sparks.reset();
    const f=Math.min(1,(1.09-t)*3);
    if(f>0)for(const p of pieces){
      const y=p.y+p.vy*t-4.91*t*t;
      if(y>0.12)sparks.place(p.x+p.vx*t,y,p.z+p.vz*t,0.045*f,0.109*f,0.009,p.angle+t*7,p.color,p.angle-t*6,t*9);
    }
    sparks.flush();
  }
  return {start,update,dispose:sparks.dispose};
}

function footballPanels(){
  // The face centres of an icosahedron and its dual generate 12 pentagons
  // amongst the 20 hexagonal panels of a stitched football.
  const axes=[], phi=(1+Math.sqrt(5))*0.5;
  for(const v of [[0,1,phi],[0,phi,1/phi],[1,1,1]]){
    for(let k=0;k<(v[0]?1:3);k++){
      for(const i of [-1,1])for(const j of [-1,1])for(const f of (v[0]?[-1,1]:[1])){
        const a=new T.Vector3(v[0]*f,v[1]*i,v[2]*j).normalize();
        const p=[a.x,a.y,a.z];
        axes.push('vec3('+[p[k],p[(k+1)%3],p[(k+2)%3]].map(x=>x.toFixed(7)).join(',')+')');
      }
    }
  }
  return axes.join(',\n');
}

export function gameBall(root,field,basket,radius,cricket=false){
  const mesh=new T.Mesh(new T.SphereGeometry(radius,40,26),new T.ShaderMaterial({
    name:cricket?'Leather cricket ball':basket?'Basketball':'Football',glslVersion:T.GLSL3,uniforms:{...field.uniforms},
    vertexShader:`
      out vec3 vBind,vN,vWorld;
      void main(){
        vBind=normal;
        vN=mat3(modelMatrix)*normal;
        vWorld=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
        // A lens shifted down to include the player's feet stretches a
        // nearby sphere into an ellipse along the ray from the optical
        // axis. Enlarge its other tangent by the secant of that angle.
        // The centre, height above grass, spin and shading stay in 3D.
        if(projectionMatrix[2].y<-.1){
          vec3 centre=modelViewMatrix[3].xyz;
          vec2 across=vec2(-centre.y,centre.x)/max(.001,length(centre.xy));
          float stretch=min(.52,length(centre)/max(.001,-centre.z)-1.);
          vec3 local=mat3(modelViewMatrix)*position;
          local.xy+=across*dot(local.xy,across)*stretch*(1.-smoothstep(2.8,6.6,length(centre)));
          gl_Position=projectionMatrix*vec4(centre+local,1.);
        }
      }`,
    fragmentShader:`
      ${COMMON}
      in vec3 vN,vBind,vWorld;
      layout(location=0) out vec4 outC;
      ${basket||cricket?'':'const vec3 centres[32]=vec3[32]('+footballPanels()+');'}
      void main(){
        vec3 d=normalize(vBind), N=normalize(vN);
        vec3 V=normalize(uCamPos-vWorld);
        vec3 paint;
        float edge;
        ${cricket?`
          float pixel=max(fwidth(d.z),.004);
          edge=1.-smoothstep(.038,.104+pixel,abs(d.z));
          vec3 white=vec3(.928,.857,.724);
          float stitch=sin(atan(d.y,d.x)*66.+d.z*18.);
          float thread=(1.-smoothstep(.012,.022+pixel,abs(abs(d.z)-.074)))*smoothstep(-.43,.26,stitch);
          float grain=sin(155.*d.y+91.*d.x)*sin(87.*d.x+93.*d.z)*.042;
          paint=mix(white*(1.+grain),vec3(.57,.014,.019),edge);
          paint=mix(paint,white,thread);
        `:basket?`
          float seam=abs(abs(d.z)-0.58+0.49*d.x*d.x);
          float dist=min(min(abs(d.x),abs(d.y)),seam);
          edge=1.-smoothstep(0.012,0.024+fwidth(dist),dist);
          float dots=sin(185.*d.x+75.*d.y)*sin(196.*d.y+67.*d.z)*sin(172.*d.z+59.*d.x);
          paint=mix(vec3(.75,.129,.023)*(1.+.17*dots),vec3(.018,.012,.009),edge);
        `:`
          float a=-2., b=-2.;
          int panel=0;
          for(int i=0;i<32;i++){
            float dist=dot(d,centres[i])-(i<12?0.013:0.);
            if(dist>a){b=a;a=dist;panel=i;}else b=max(b,dist);
          }
          edge=1.-smoothstep(.002,.006+fwidth(a-b),a-b);
          paint=panel<12?vec3(.017,.022,.048):vec3(.878,.851,.786);
          paint=mix(paint,vec3(.02,.021,.024),edge*.78);
          if(panel>=12 && a-b<.018 && (panel%3)==0)paint=mix(paint,vec3(.03,.37,.36),.68);
        `}
        float lit=openAt(vWorld.xz)*(1.-builtShade(vWorld.xz));
        vec3 sky=mix(uBounceColor,uSkyColor,clamp(.53+.47*N.y,0.,1.));
        vec3 light=sky+uSunColor*max(.0,.19+.68*dot(uSunDir,N))*lit+vec3(.14)/max(.1,uEye);
        light+=lampsAt(vWorld.xz,vWorld.y,N);
        float shine=pow(max(0.,dot(N,normalize(uSunDir+V))),38.)*(1.-edge);
        outC=vec4(applyFog(paint*light+shine*.16*uSunColor*lit,vWorld),.39);
      }`,
  }));
  mesh.name=mesh.material.name;
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms:{uDensity:{value:0.5}},transparent:true,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-25,
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUv;uniform float uDensity;void main(){
      vec2 q=vUv*2.-1.;gl_FragColor=vec4(.012,.016,.024,uDensity*(1.-smoothstep(.0,1.,dot(q,q))));}`,
  }));
  shadow.name='Ball shadow';
  root.add(mesh,shadow);
  const turn=new T.Quaternion(),axis=new T.Vector3();
  let lastX,lastZ;
  const centre=new T.Vector3();
  function display(p,ground,spin){
    mesh.visible=shadow.visible=!!p;
    if(!p){field.pitchTrace?.stop(mesh);return;}
    mesh.position.copy(p);
    const marks=field.pitchTrace;
    if(marks&&!basket&&!cricket){
      if(Math.abs(p.y-ground-radius)>.011)marks.stop(mesh);
      else{
        mesh.getWorldPosition(centre);
        marks.sample(mesh,centre.x,centre.y-p.y+ground,centre.z);
      }
    }
    if(spin==null){
      // Integrate the roll about the axis perpendicular to travel. A
      // restart or teleport resets the previous contact point only.
      if(lastX!=null){
        const dx=p.x-lastX,dz=p.z-lastZ,d=Math.hypot(dx,dz);
        if(d>.00001&&d<1.83)mesh.quaternion.premultiply(
          turn.setFromAxisAngle(axis.set(dz/d,0,-dx/d),d/radius)).normalize();
      }
      lastX=p.x;lastZ=p.z;
    }else mesh.rotation.set(spin,0.23*spin,0.44);
    const width=(cricket?.142:.37)+.16*p.y;
    shadow.position.set(p.x,ground+0.011,p.z);
    shadow.scale.set(width,1,width);
    shadow.material.uniforms.uDensity.value=0.51/(1+0.37*p.y);
  }
  function dispose(){
    field.pitchTrace?.stop(mesh);
    for(const obj of [mesh,shadow]){obj.removeFromParent();obj.geometry.dispose();obj.material.dispose();}
  }
  return {display,dispose};
}
