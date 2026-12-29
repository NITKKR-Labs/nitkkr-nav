import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,DataUtils,Float16BufferAttribute,Float32BufferAttribute,Group,Mesh} from 'three';
import {columnMask,rowSpan} from '../src/campus/lawn-trim.js';
import {clearPaving} from '../src/campus/paving.js';

test('Packed spans admit the same centres as independent edge tests, including exact ties',()=>{
  const span={};
  for(const origin of [-1024,-3.73,0,51.938])for(const scale of [4,16]){
    const centre=i=>scale===4?origin+.25*i+.125:origin+(i+.5)/scale;
    for(let i=0;i<128;i++)for(const bias of [-1e-12,0,1e-12]){
      // Clip an inclined edge against a second edge and a near-parallel
      // third edge. Include zero slopes and intervals less than a bit wide.
      const left=i%8,right=127-left;
      const u=i%3?.73:0,s=i%2?-1.63:0,m=i%5?-1e-8:1;
      const e=u*centre(i)+bias,f=s*centre(127-i)-bias,g=m*centre((i*37)%128);
      const hit=rowSpan(span,left,right,origin,scale,u,e,s,f,m,g);
      for(let col=0;col<128;col+=4){
        let expected=0;
        for(let j=col;j<col+4;j++){
          const x=centre(j);
          if(j>=left&&j<=right&&u*x>=e&&s*x>=f&&m*x>=g)expected|=1<<(j-col);
        }
        const actual=hit&&span.from<=col+3&&span.to>=col?columnMask(span.from,span.to,col):0;
        assert.equal(actual,expected);
      }
    }
  }
});

test('Packed finish IDs preserve lawn, footbridge, leaves, water and narrow path boundaries',()=>{
  function scene(packed){
    const root=new Group();
    root.position.set(-4.25,0,-7.125);
    root.rotation.y=.13;
    function strip(x,width,y,finish,param=0,rise=0,water=false){
      const g=new BufferGeometry();
      g.setAttribute('position',new Float32BufferAttribute([
        x,y,0,x+width,y,0,x+width,y+rise,12,x,y+rise,12
      ],3));
      // Both triangles start with vertex one. A 38 in the parameter
      // slot alone must never turn an ordinary floor into a lawn.
      g.setIndex([1,2,3,1,3,0]);
      const marks=[1,38,0,finish,param,0,1,0,0,1,0,0];
      g.setAttribute('aMark',packed?
        new Float16BufferAttribute(marks.map(v=>DataUtils.toHalfFloat(v)),3):
        new Float32BufferAttribute(marks,3));
      const mesh=new Mesh(g);
      mesh.userData.waterSurface=water;
      root.add(mesh);
    }
    strip(0,16,.041,38);
    strip(2,2,.56,28,2.309,.138);
    strip(5,2,.21,5,-1);
    strip(8,2,.56,28,.2);
    strip(11,2,.19,1,0,0,true);
    strip(13.97,.08,.075,1);
    const data=new Uint8Array(32*32*4);
    let trim;
    const field={uniforms:{
      tMap:{value:{image:{width:32,data}}},uExtentMin:{value:{x:-8,y:-10}}
    },blades:{setTrim:t=>{trim=t;}}};
    const {covered,surfaceAt,stats}=clearPaving(field,[root]);
    assert.equal(stats.floors,8);
    for(const [x,paved,height,deck] of [[3,true,.629,true],[6,false,.041,false],
      [9,false,.041,false],[12,true,.041,false],[14,true,.075,false]]){
      const X=root.position.x+Math.cos(.13)*x+Math.sin(.13)*6;
      const Z=root.position.z-Math.sin(.13)*x+Math.cos(.13)*6;
      assert.equal(covered(X,Z),paved);
      const support={};
      assert.ok(Math.abs(surfaceAt(X,Z,support)-height)<1e-6);
      assert.equal(support.deck,deck);
    }
    return {stats,data,trim};
  }
  assert.deepEqual(scene(true),scene(false));
});
