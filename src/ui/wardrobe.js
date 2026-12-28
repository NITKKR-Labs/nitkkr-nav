import { WebGLRenderTarget,Scene,PerspectiveCamera,Color } from 'three';
import { $,all,icon,btn,esc,tool,set,get } from './common.js';
import { LOOK_OPTIONS as looks,DEFAULT_LOOK,DEFAULT_COLOR,COLORS } from '../social/index.js';

// A preset only changes the garments. The visitor always keeps their
// preferred build, hair, accessories and skin tone.
const editions=[
  ['Matcha',7,10,1,2,'#586c54'],
  ['Blue hour',6,8,0,1,'#556c78'],
  ['Courtside',3,5,2,5,'#775656'],
  ['Graphite',4,9,1,3,'#555f56'],
  ['Scarlet',6,1,0,0,'#466661'],
  ['Kickoff',2,2,2,2,'#435c73'],
  ['Amethyst',1,4,4,2,'#655473'],
  ['Avenue',7,0,0,5,'#436c67'],
  ['Chai break',5,3,3,4,'#806349'],
].filter(([,shirt,color,pants])=>looks.shirt[shirt]&&COLORS[color]&&looks.pants?.[pants])
  .map(([name,shirt,color,pants,bottom,shade])=>({name,shirt,color:COLORS[color],pants,bottom,shade}));
const colorNames=['Teal','Red','Azure','Mustard','Iris','Berry','Navy','Olive','Cream','Black','Sage','Sky'];
const baseNames=['Indigo','Washed blue','Ink','Khaki','Camel','Stone','Plum','Graphite'];
const tabs=['Outfits','Clothes','Hair & face'];
const active=bool=>' aria-pressed="'+String(bool)+'"';
const pixels=(w,h=w)=>new ImageData(new Uint8ClampedArray(w*h*4),w,h);
const gear=(key,label,on)=>'<button class="gear" data-act="dress/'+key+'" type="button"'+active(on)+'>'+icon(on?'Check':'Plus',15)+label+'</button>';
const viewButtons=()=>tool('dress/turn/-1','RotateCcw','Turn left','glass')+tool('dress/zoom','Scan','Close-up','glass')+tool('dress/turn/1','RotateCw','Turn right','glass');

// Both previews borrow the near avatar's rig and shape buffers. Use a
// single context on mobile. The little portraits share one GPU readback.
function createStudio(r){
  const {renderer,social}=r;
  const studio=new Scene(),camera=new PerspectiveCamera(28,1,.1,10);
  const avatar=social.createPortrait();
  studio.add(avatar.group);
  const size=r.phone?360:484;
  const sw=r.phone?122:146,sh=r.phone?152:174;
  const target=new WebGLRenderTarget(size,size,{samples:Math.min(renderer.capabilities.maxSamples,2)});
  const strip=new WebGLRenderTarget(3*sw,3*sh);
  const stamp=pixels(size),samples=pixels(strip.width,strip.height);
  const portraitBytes=new Uint8Array(stamp.data.buffer),stripBytes=new Uint8Array(samples.data.buffer);
  const prev=new Color();
  let pending=false,lookKey='';
  function draw(rt,fn){
    const old=renderer.getRenderTarget(),oldAlpha=renderer.getClearAlpha(),clear=renderer.autoClear;
    renderer.getClearColor(prev);
    try{
      renderer.setClearColor(0,0);renderer.autoClear=false;
      rt.viewport.set(0,0,rt.width,rt.height);
      renderer.setRenderTarget(rt);renderer.clear();
      fn();
    }finally{
      renderer.setRenderTarget(old);renderer.autoClear=clear;renderer.setClearColor(prev,oldAlpha);
    }
  }
  function pose(angle,t,settings,bust,aspect){
    avatar.group.rotation.y=angle;avatar.update(t,settings);
    const chest=bust?1.646:.955;
    camera.aspect=aspect;camera.updateProjectionMatrix();
    camera.position.set(0,bust?1.687:1.289,bust?1.217:4.271);
    camera.lookAt(0,chest,0);
    renderer.render(studio,camera);
  }
  const copy=(node,stamp,w=stamp.width,h=stamp.height,x=0,y=0)=>{
    if(!node?.isConnected)return;
    if(node.width!==w||node.height!==h){node.width=w;node.height=h;}
    node.getContext('2d').putImageData(stamp,-x,-y,x,y,w,h);
  };
  async function render(node,t,angle,zoom){
    if(pending||!node?.isConnected)return;
    pending=true;
    try{
      draw(target,()=>pose(angle,t,{},zoom,1));
      await renderer.readRenderTargetPixelsAsync(target,0,0,size,size,portraitBytes);
      copy(node,stamp);
      const deck=$('editions');
      if(!deck||deck.dataset.ready||!editions.length)return;
      const {look}=social.getState();
      const identity=[look.body,look.face,look.hair,look.skin,look.pack,look.glasses].join('/');
      if(identity!==lookKey){
        draw(strip,()=>{
          for(const [i,{color,shirt,pants,bottom}] of editions.entries()){
            strip.viewport.set((i%3)*sw,Math.floor(i/3)*sh,sw,sh);
            renderer.setRenderTarget(strip);
            pose(-.293,.231,{look:{...look,shirt,pants,bottom},color},false,sw/sh);
          }
        });
        await renderer.readRenderTargetPixelsAsync(strip,0,0,strip.width,strip.height,stripBytes);
        lookKey=identity;
      }
      for(const [i,mini] of all('canvas',deck).entries())copy(mini,samples,sw,sh,(i%3)*sw,Math.floor(i/3)*sh);
      deck.dataset.ready='1';
    }finally{pending=false;}
  }
  return {render,get busy(){return pending;}};
}
const caption=s=>'<h4 class="caption">'+esc(s)+'</h4>';
function dyes(key,choices,value){
  const skin=key==='skin',shirt=key==='color';
  const kind=skin?'Skin tone':shirt?'Top colour':'Bottom colour';
  return caption(kind)+'<div class="dyes swatches '+(skin?'tones':shirt?'shirts':'bottoms')+'" role="group" aria-label="'+kind+'">'+choices.map((opt,i)=>{
    const selected=value===i;
    const label=opt.name||(shirt?colorNames:baseNames)[i]||'Colour '+(i+1);
    return '<button type="button" data-act="dress/'+key+'/'+i+'" title="'+esc(label)+'" aria-label="'+esc(label)+'"'+active(selected)+
      ' style="--swatch:'+(opt.color||opt)+'">'+(selected?icon('Check',17):'')+'</button>';
  }).join('')+'</div>';
}
function stepper(title,key,n){
  if(!looks[key])return '';
  return '<div class="cut">'+tool('dress/'+key+'/-1','ChevronLeft','Previous '+title)+
    '<div><span>'+title+'</span><strong aria-live="polite">'+esc(looks[key][n])+'</strong></div>'+
    tool('dress/'+key+'/1','ChevronRight','Next '+title)+'</div>';
}
const select=(v,choices,action,key)=>'<div class="style-tabs '+key+'" role="group" aria-label="'+(key==='body'?'Avatar':'Customise')+'">'+
  choices.map((label,i)=>'<button type="button"'+active(v===i)+' data-act="dress/'+action+'/'+i+'">'+esc(label)+'</button>').join('')+'</div>';

export function wardrobe(r,app){
  let angle=-.355,zoom=false,studio=null,last=-Infinity,t=0,drag=null,dirty=true,failed=false;
  let section=0;
  const state=()=>r.social.getState();
  function page(look,color){
    if(section===0&&editions.length){
      return '<div id="editions">'+editions.map((e,i)=>{
        const chosen=look.shirt===e.shirt&&look.pants===e.pants&&look.bottom===e.bottom&&color===e.color;
        return '<button type="button" data-act="dress/outfit/'+i+'" class="outfit-choice" style="--dye:'+e.shade+'"'+active(chosen)+'>'+
          '<canvas aria-hidden="true" width="142" height="174"></canvas><span>'+e.name+'</span>'+icon('Check',14)+'</button>';
      }).join('')+'</div>';
    }
    if(section===2)return '<div class="details face-options">'+stepper('Hair','hair',look.hair)+
      stepper('Face','face',look.face??0)+dyes('skin',looks.skin,look.skin)+
      '<div class="gear-list">'+gear('glasses','Glasses',look.glasses)+gear('pack','Backpack',look.pack)+'</div></div>';
    return '<div class="details">'+stepper('Top','shirt',look.shirt)+dyes('color',COLORS,COLORS.indexOf(color))+
      stepper('Bottoms','pants',look.pants)+(looks.bottom?dyes('bottom',looks.bottom,look.bottom):'')+'</div>';
  }
  function controls(){
    const {look,color}=state();
    return select(section,tabs,'tab','sections')+'<div id="dressing">'+page(look,color)+'</div>'+
      '<div class="dress-save">'+btn('dress/reset','Reset','','ghost','title="Restore defaults"')+
      btn('dress/done','Done','Check','primary')+'</div>';
  }
  function html(){
    return '<div class="studio"><div class="pose-column">'+
      '<div id="body-options">'+select(state().look.body,looks.body||['Student'],'body','body')+'</div>'+
      '<div class="portrait" id="portrait" role="group" aria-label="3D student preview">'+
      '<span class="studio-grid"></span><canvas aria-label="Drag to turn" id="doll" width="440" height="440"></canvas>'+
      '<div class="studio-bottom">'+viewButtons()+'</div></div></div><div id="outfit">'+controls()+'</div></div>';
  }
  function setZoom(v){
    zoom=v;
    $('portrait').classList.toggle('close-up',zoom);
    $('portrait').querySelector('[data-act="dress/zoom"]').setAttribute('aria-pressed',String(zoom));
    dirty=true;
  }
  function mount(){
    const holder=$('portrait');
    if(!holder)return;
    setZoom(zoom);drag=null;
    holder.addEventListener('pointerdown',e=>{
      if(e.button!==0||e.target.closest('button'))return;
      drag={x:e.clientX,id:e.pointerId};
      holder.setPointerCapture(e.pointerId);
    });
    holder.addEventListener('pointermove',e=>{
      if(drag&&drag.id===e.pointerId){
        angle+=(e.clientX-drag.x)*.022;
        drag.x=e.clientX;dirty=true;
      }
    });
    holder.addEventListener('lostpointercapture',()=>{drag=null;});
    tick(.001);
  }
  function tick(dt){
    t+=dt;
    if(failed||studio?.busy||(!dirty&&(t-last<1/(r.phone?12:20)||r.reduced())))return;
    dirty=false;last=t;
    if(!studio)studio=createStudio(r);
    studio.render($('doll'),r.reduced()?0:t,angle,zoom).catch(err=>{
      failed=true;console.error(err);r.notify('The preview is unavailable. Your changes still apply.');
    });
  }
  function action(key,arg,button){
    if(key==='done'){app.prefer('student',true);app.back();return;}
    if(key==='turn'){angle+=+arg*Math.PI*.377;dirty=true;return;}
    if(key==='zoom'){setZoom(!zoom);return;}
    const {look}=state();
    if(key==='tab'){
      section=+arg;setZoom(section===2);
    }else{
      if(key==='color')app.prefer('color',COLORS[+arg]);
      else if(key==='reset'){
        app.prefer('color',DEFAULT_COLOR);r.social.setLook({...DEFAULT_LOOK,face:0});
        section=0;angle=-.355;setZoom(false);
      }else if(key==='glasses'||key==='pack'){
        r.social.setLook({[key]:!look[key]});
        if(key==='pack'){setZoom(false);angle=state().look.pack?2.36:-.355;}
      }else if(key==='shirt'||key==='hair'||key==='pants'||key==='face'){
        const n=looks[key].length;
        r.social.setLook({[key]:((look[key]??0)+n+Number(arg))%n});
        if(key==='face'){
          setZoom(true);
          if(Math.cos(angle)<.4)angle=-.17;
        }
      }else if(key==='skin'||key==='bottom')r.social.setLook({[key]:+arg});
      else if(key==='body'){
        const v=+arg;
        if(v===look.body)return;
        // Keep a style the visitor selected for either avatar.
        set('hair-'+look.body,look.hair);
        const preferred=+get('hair-'+v,v===1?7:0);
        r.social.setLook({body:v,hair:looks.hair[preferred]?preferred:0});
      }else if(key==='outfit'){
        const {shirt,pants,bottom,color}=editions[+arg];
        app.prefer('color',color);
        r.social.setLook({shirt,pants,bottom});
        angle=-.355;setZoom(false);
      }else return;
      app.prefer('student',true);
      if(key==='pack'||key==='reset')set('backpack',state().look.pack);
      set('look',state().look);
    }
    const focus=button?.dataset.act;
    const options=$('body-options');
    options.innerHTML=select(state().look.body,looks.body||['Student'],'body','body');
    if(key==='outfit'){
      all('.outfit-choice').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===+arg)));
    }else $('outfit').innerHTML=controls();
    if(focus)all('.studio button').find(b=>b.dataset.act===focus)?.focus({preventScroll:true});
    dirty=true;
  }
  return {html,mount,tick,action};
}
