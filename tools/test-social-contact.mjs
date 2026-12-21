// Run the actual campus, then compare visible shoes against rendered
// heights and the positions of the projected contact shadows.
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {start} from './browser.mjs';
const output=process.env.OUT||'/tmp/nit-social/contact';
await mkdir(output,{recursive:true});
const mobile=!!process.env.MOBILE;
const {browser,page,errors}=await start({mobile,width:mobile?390:1280,height:mobile?844:720,
  query:'step&nopad&dpr=1&quality='+(mobile?'low':'high')});
try{
  const report=await page.evaluate(cast=>{
    const a=window.__tg;
    document.body.classList.add('playing');
    a.setThird(true);
    a.social.setCrowd(!cast);
    a.climate.theme('native',true);a.climate.weather('clear');a.climate.hour(15.25);
    const h=a.paving.surfaceAt;
    const point=(x,z,yaw,u,v)=>h(x+Math.cos(yaw)*u+Math.sin(yaw)*v,z-Math.sin(yaw)*u+Math.cos(yaw)*v);
    const steps=[6.1,6.52,6.88,7.28,7.61,9.86,13.27].map(z=>point(151.77,-108.95,-8.3*Math.PI/180,1,z));
    const library=[-1,6,14,19].map(z=>point(-93,62.5,81.2*Math.PI/180,1,z));
    window.contact=(place,hour)=>{
      a.climate.hour(hour);
      a.places.goTo(place);
      for(let i=0;i<12;i++)a.tick(.031);
      const group=a.social.group,shade=group.children.find(o=>o.name==='Student contact shadows');
      const bodies=[],contacts=[],m=a.camera.matrixWorld.clone();
      const pose=m.clone(),v=a.camera.position.clone(),p=v.clone();
      for(const mesh of group.children.slice(0,2)){
        const attrs=mesh.geometry.attributes;
        const texture=mesh.material.uniforms.tPeople.value.image;
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,m);
          const [x,y,z]=m.elements.slice(12,15);
          if(Math.hypot(x-a.player.x,z-a.player.z)>12)continue;
          const row=attrs.aTraits.getW(i)*texture.width*4;
          const shoes=[Infinity,Infinity];
          for(let j=0;j<attrs.position.count;j++)if(attrs.aPart.getX(j)===2){
            const side=attrs.position.getX(j)<0?0:1;
            p.setScalar(0);
            for(let k=0;k<4;k++){
              const weight=attrs.aWeights.getComponent(j,k);
              if(!weight)continue;
              const joint=attrs.aJoints.getComponent(j,k);
              v.fromBufferAttribute(attrs.position,j);
              v.x+=Math.sign(v.x)*(Math.abs(v.x)-.117)*.137;
              v.z+=.087*(v.z-.021);
              const f=Math.min(1,Math.max(0,(v.y-.016)/.06));
              v.y+=.008*f*f*(3-2*f);
              pose.fromArray(texture.data,row+16*joint);
              p.addScaledVector(v.applyMatrix4(pose),weight);
            }
            p.applyMatrix4(m);
            shoes[side]=Math.min(shoes[side],p.y-(h(p.x,p.z)??0));
          }
          bodies.push({x,y,z,height:h(x,z),shoes});
        }
      }
      for(let i=0;i<shade.count;i++){
        if(shade.geometry.attributes.aLayer.getY(i)>-.5)continue;
        shade.getMatrixAt(i,m);
        const [x,y,z]=m.elements.slice(12,15);
        if(Math.hypot(x-a.player.x,z-a.player.z)>12)continue;
        contacts.push({x,y,z,height:h(x,z)});
      }
      // Depth-biased roads and courts can hide a numerically correct
      // shadow. Compare the same camera twice, first with contacts only.
      let darker=0;
      if(cast){
        const gl=a.renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
        function pixels(){
          const bytes=new Uint8Array(w*h*4);
          a.frame.render(a.scene,a.camera);
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
          return bytes;
        }
        const count=shade.count;
        let i=0;
        while(i<count&&shade.geometry.attributes.aLayer.getY(i)<.5)i++;
        shade.count=i;
        const base=pixels();
        shade.count=count;
        const withCast=pixels();
        for(let j=0;j<base.length;j+=4){
          if(base[j]+base[j+1]+base[j+2]-withCast[j]-withCast[j+1]-withCast[j+2]>36)darker++;
        }
      }
      const uniform=a.field.uniforms;
      return {bodies,contacts,cast:{darker,
        sun:uniform.uSunDir.value.toArray(),color:uniform.uSunColor.value.toArray(),
        cloud:uniform.uCloudShade.value,night:uniform.uNight.value,
        stamps:Array.from(shade.geometry.attributes.aLayer.array.slice(0,Math.min(4,shade.count)*4))}};
    };
    return {steps,library,stats:a.paving.stats};
  },!!process.env.CAST);
  console.log('Rendered supports',JSON.stringify(report));
  for(const place of process.env.CAST?['tennis-court','gh4','sports-ground','oat','market']:['library','market','main-building']){
    const result=await page.evaluate(([id,hour])=>window.contact(id,hour),[place,Number(process.env.HOUR||15.25)]);
    console.log(place,JSON.stringify(result));
    const hero=result.bodies[0];
    if(process.env.CAST&&place!=='market'&&!process.env.HOUR)
      assert(result.cast.darker>80,'Sun cast hidden by the walking surface at '+place);
    if(!process.env.CAST)assert(hero?.shoes.every(s=>Number.isFinite(s)&&s>=-.004&&s<.012),'Trainer contact at '+place);
    assert(result.contacts.length>=2,'Missing contact shadow at '+place);
    for(const mark of result.contacts){
      if(mark.height==null)continue;
      assert(Math.abs(mark.y-mark.height-.006)<.002,'Shadow support at '+place);
    }
    await page.screenshot({path:output+'/'+place+'.jpg',type:'jpeg',quality:96});
  }
  for(const [i,height] of [.276,.276,.184,.092,.034,.034,.034].entries())assert(Math.abs(report.steps[i]-height)<.003);
  for(const [i,height] of [.116,.115,.032,.032].entries())assert(Math.abs(report.library[i]-height)<.003);
  assert.equal(errors.length,0);
}finally{await browser.close();}

