import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {AnimationClip,AnimationMixer} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {Animator} from '../src/figure/animator.js';

async function load(id){
  const bytes=await readFile(new URL('../public/figure/'+id+'.glb',import.meta.url));
  return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
}
function bonesOf(rig){
  const bones={};
  rig.traverse(o=>{if(o.isBone)bones[o.name]=o;});
  return bones;
}

test('The three animation layers share samples and blend like independent track copies',async t=>{
  const [{scene:object},{animations}]=await Promise.all(['starter-man','starter-man-clips'].map(load));
  const man={object,bones:bonesOf(object),clips:{},raw:{},motion:{}};
  for(const raw of animations){
    man.raw[raw.name]=raw;
    man.clips[raw.name]=new AnimationClip(raw.name,raw.duration,raw.tracks.filter(t=>!t.name.startsWith('root.')));
    man.motion[raw.name]={speed:0}; // Sample explicit times independently of the walker's speed.
  }
  const reference=clone(object),mixer=new AnimationMixer(reference),bones=bonesOf(reference);
  const player=new Animator(man);
  const actions=new Set(),cases=[];
  let bytes=0,tracks=0;
  for(const clip of Object.values(man.clips)){
    const current=player.actions.map(layer=>layer[clip.name]);
    const previous=current.map((action,i)=>{
      actions.add(action);
      const shared=action.getClip();
      assert.equal(shared.tracks,clip.tracks);
      assert.equal(shared.blendMode,clip.blendMode);
      const copy=mixer.clipAction(i?clip.clone():clip);
      if(i)for(const track of copy.getClip().tracks){
        bytes+=track.times.byteLength+track.values.byteLength;
        tracks++;
      }
      copy.play();copy.setEffectiveWeight(0);copy.timeScale=0;
      return copy;
    });
    cases.push({clip,current,previous});
  }
  assert.equal(actions.size,animations.length*3);
  assert.ok(bytes>0);
  // Overlapping layers use different playback times and weights. Reusing
  // one UUID would couple their clocks and change the resulting matrices.
  let compared=0;
  for(const {clip,current,previous} of cases){
    for(let frame=0;frame<4;frame++){
      for(const layer of [current,previous])layer.forEach((action,i)=>{
        action.time=(.09+.21*frame+.08*i)*clip.duration;
        action.setEffectiveWeight([.13,.33,.54][i]);
      });
      player.mixer.update(0);object.updateMatrixWorld(true);
      mixer.update(0);reference.updateMatrixWorld(true);
      for(const [joint,bone] of Object.entries(bones)){
        assert.deepEqual(man.bones[joint].matrixWorld.elements,bone.matrixWorld.elements,clip.name+' '+joint);
        compared+=16;
      }
    }
    for(const action of [...current,...previous])action.setEffectiveWeight(0);
  }
  t.diagnostic(animations.length+' clips, '+compared+' values checked, '+tracks+' duplicate tracks ('+bytes+' bytes) avoided');
});
