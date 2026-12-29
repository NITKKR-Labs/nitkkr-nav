import {gardenPools,aeWorld,aeRoadStart,bridge} from '../campus/architecture/ae-layout.js';
import {promenade} from '../campus/avenue-plan.js';
import {MAP,OUTLINE,ROADS,WALK} from '../campus/map.js';
import {clamp,metres,dist} from './common.js';

const TAU=Math.PI*2;
import {GROUPS} from './place-groups.js';
export {GROUPS};
const priority=['main-gate','golden-jubilee','main-building','lake','market','library','sports-complex','central-park','h8','h10','gh4','oat','h3','gh1','h2','h4','h5','h6','h7','h9','h11','h1','gh2','gh3','kuk-gate','senate-hall','sports-ground','guest-house'];
function rank(p){const i=priority.indexOf(p.id);return i<0?199:i;}
const fill=(ctx,c)=>{ctx.fillStyle=c;ctx.fill('evenodd');};
const stroke=(ctx,c,w=1)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();};
function circle(ctx,x,y,r,c,border=null,w=1){
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);fill(ctx,c);
  if(border)stroke(ctx,border,w);
}
function trace(ctx,ring,loop=true){
  if(!ring||!ring.length)return;
  ctx.moveTo(...ring[0]);
  for(let i=1;i<ring.length;i++)ctx.lineTo(...ring[i]);
  if(loop)ctx.closePath();
}
function polygon(ctx,ring,c,border,holes){
  ctx.beginPath();trace(ctx,ring);
  if(holes)for(const h of holes)trace(ctx,h);
  fill(ctx,c);if(border)stroke(ctx,border,.83);
}
function road(ctx,r,colour,width){
  ctx.beginPath();trace(ctx,r.pts,false);stroke(ctx,colour,width);
}
function round(ctx,x,y,w,h,r,col){
  ctx.beginPath();
  if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);
  fill(ctx,col);
}
export function contains([x,y],ring){
  let yes=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes;
  }
  return yes;
}
const INK='#162323';
function base(canvas,entries,trees,scale) {
  const c=canvas.getContext('2d',{alpha:false}),dim=canvas.width;
  c.fillStyle=INK;c.fillRect(0,0,dim,dim);c.save();c.translate(dim*.5,dim*.5);
  c.scale(scale,scale);c.translate(35,-160);
  c.lineJoin=c.lineCap='round';
  polygon(c,OUTLINE,'#243e37','#708b75');
  for(let k=-11;k<=11;k++){
    c.beginPath();c.moveTo(k*100,-1000);c.lineTo(k*100,1200);
    c.moveTo(-1040,k*100);c.lineTo(1040,k*100);stroke(c,'#dcefe309',.9);
  }
  for(const g of MAP.green)polygon(c,g.polygon,'#315345');
  for(const [x,z,,h] of trees.trees){
    circle(c,x,z,clamp(h*.28,1.5,5),'#45694473');
  }
  for(const s of MAP.sports){
    const court=s.kind==='court'||s.tags?.sport==='tennis';
    polygon(c,s.polygon,s.kind==='swimming_pool'?'#348091':s.kind==='running_track'?'#8e5f46':court?'#886248':'#46654d','#aac7aa80');
  }
  for(const w of MAP.water)polygon(c,w.polygon,'#276176','#458093');
  for(const {x0,x1,z0,z1} of gardenPools)polygon(c,[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(p=>aeWorld(...p)),'#307082','#64a6b3');
  c.beginPath();trace(c,[aeWorld(aeRoadStart,bridge.z),aeWorld(43.13,bridge.z)],false);stroke(c,'#ae9981',bridge.width);
  for(const {building:b} of entries){
    for(const ring of b.grounds?.paved||[])polygon(c,ring,'#46524c');
    for(const ring of b.grounds?.lawns||[])polygon(c,ring,'#385341');
  }
  for(const r of ROADS)road(c,r,'#192a2a',r.half*2+2.95);
  for(const r of ROADS)road(c,r,r.rank>1?'#7e8b80':'#586e66',Math.max(2.6,r.half*2+.8));
  c.beginPath();trace(c,promenade,false);stroke(c,'#d6bf94',2.20);
  for(const {building:b,group} of entries){
    const color=GROUPS[group]?.[2]||'#c3c2b3';
    c.save();c.translate(1.8,3);polygon(c,b.footprint,'#12222390',null,b.holes);c.restore();
    polygon(c,b.footprint,color+'6b',color+'94',b.holes);
  }
  c.setLineDash([4,5]);c.beginPath();trace(c,OUTLINE);stroke(c,'#c3c99d77',1.2);
  c.restore();
}
function marker(c,x,y,heading,small,accent='#f4fbff'){
  c.save();c.translate(x,y);c.rotate(heading);
  if(small)c.scale(.84,.84);
  const fade=c.createRadialGradient(0,0,0,0,0,54);
  fade.addColorStop(0,accent+'66');fade.addColorStop(1,accent+'00');
  c.beginPath();c.moveTo(0,0);c.arc(0,0,54,-2.21,-.93);fill(c,fade);
  c.beginPath();c.moveTo(0,-13);c.lineTo(9,9);c.lineTo(0,5);c.lineTo(-9,9);c.closePath();
  c.lineJoin='round';stroke(c,'#0b171b',4);fill(c,accent);
  c.restore();
}
const makeCanvas=dim=>{const c=document.createElement('canvas');c.width=c.height=dim;return c;};
export function createCartography({places,trees,directory,player,camera,indoor,guide,social,locate,canStand,phone},getDrone){
  let chart=null,baseMap=null,selection=null,buttons=[],filter=null,
    w=0,h=0,s=1,cx=-20,cz=188,layout=null;
  const ratio=phone?.75:1.25, names=places.list.slice().sort((a,b)=>rank(a)-rank(b));
  const origin=()=>indoor.current?.entry||getDrone()||player;
  const mini=()=>document.getElementById('mini');
  function build(){
    if(baseMap)return;
    baseMap=makeCanvas(2048*ratio);base(baseMap,directory.structures,trees,ratio);
  }
  function draw(canvas,small=false){
    if(!canvas)return;
    build();
    const pos=origin(),size=small?1.65:Math.min(2,devicePixelRatio||1);
    const width=small?146:w,height=small?146:h;
    if(!width||!height)return;
    const pixels=Math.round(width*size),rows=Math.round(height*size);
    if(canvas.width!==pixels)canvas.width=pixels;
    if(canvas.height!==rows)canvas.height=rows;
    const c=canvas.getContext('2d',{alpha:false}),mx=small?pos.x:cx,mz=small?pos.z:cz;
    const k=small?.825:s, x=a=>(a-mx)*k+width*.5, y=a=>(a-mz)*k+height*.5;
    c.setTransform(size,0,0,size,0,0);
    c.fillStyle=INK;c.fillRect(0,0,width,height);
    c.imageSmoothingEnabled=true;c.lineJoin=c.lineCap='round';
    c.drawImage(baseMap,x(-1059),y(-864),2048*k,2048*k);
    if(!small){
      buttons=[];
      const entry=selection?.entry||directory.find(selection?.id)||
        (selection?.building&&directory.structures.find(q=>q.label===selection.building));
      if(entry){
        c.save();c.translate(x(0),y(0));c.scale(k,k);
        for(const q of directory.structures){
          if(q===entry||entry.profile&&q.id===entry.id){
            const b=q.building;
            polygon(c,b.footprint,'#9fdbff99',null,b.holes);
            stroke(c,'#fafeff',1.65/k);
          }
        }
        c.restore();
      }
    }
    const preview=!small&&selection&&layout?.route;
    const route=preview||guide.line;
    if(route?.length){
      c.beginPath();
      c.moveTo(x(route[0][0]),y(route[0][1]));
      for(let i=1;i<route.length;i++)c.lineTo(x(route[i][0]),y(route[i][1]));
      stroke(c,'#162621',small?4:6);
      if(preview)c.setLineDash([5,5]);
      stroke(c,'#95dcff',small?2.4:3.2);c.setLineDash([]);
      const [a,b]=route.at(-1);circle(c,x(a),y(b),small?4:6,'#95dcff','#1d2b2c',2);
    }
    const gps=locate.fix;
    if(gps&&gps.inside){
      circle(c,x(gps.x),y(gps.z),gps.sure*k,'#5ebcf42e','#98d2f384');
      circle(c,x(gps.x),y(gps.z),4,'#69b8ef','#fff',2);
    }
    const px=x(pos.x),py=y(pos.z);
    if(!small){
      const labels=[],hits=[[px-11,py-11,px+11,py+11],...layout.exclusions];
      c.font='750 12px Manrope,sans-serif';c.textBaseline='middle';
      const list=filter||names;
      const add=(p,active,reserve=false)=>{
        const ax=x(p.x),az=y(p.z);
        if(ax < -30||ax>width+30||az < -30||az>height+30)return;
        const main=active||rank(p)<24||filter!==null;
        const tone=GROUPS[p.group]?.[2]||'#ecf3ff',label=p.short||p.name;
        let sz=main?4:2.6;
        if(active)sz=7;
        const text=active&&p.name.length<25?p.name:label;
        const bw=c.measureText(text).width+15;
        let ly=clamp(az-36,4,height-22),lx=clamp(ax-bw*.5,4,width-bw-4);
        // An active label must stay visible as the user pans under the
        // zoom buttons. Other labels yield to the compass and map chrome.
        const bar=layout.tools;
        if(active&&lx+bw>bar.x&&ly<bar.bottom&&ly+22>bar.y){
          if(bar.row)ly=bar.bottom+5;
          else lx=Math.max(4,bar.x-bw-5);
        }
        if(reserve){
          hits.push([lx,ly,lx+bw,ly+22],[ax-13,az-13,ax+13,az+13]);
          return;
        }
        const show=active||((k>1.36||main)&&!hits.some(([a,b,w,h])=>lx-3<w&&lx+bw+3>a&&ly-2<h&&ly+24>b));
        if(show){
          hits.push([lx,ly,lx+bw,ly+22]);
          labels.push({lx,ly,bw,text,p,active,tone});
        }
        if(active)circle(c,ax,az,13,'#98daff3b','#9fdbffa8');
        circle(c,ax,az,sz,active?'#f9fdff':tone,'#142421',sz>3?1.65:1);
        buttons.push([ax-8,az-8,16,16,p]);
      };
      if(selection)add(selection,true,true);
      for(const p of list)if(p.id!==selection?.id)add(p,false);
      if(selection)add(selection,true);
      // Small-screen overviews have many pins within a label's width. Draw
      // text last so neither the lettering nor its tap target is punctured.
      for(const {lx,ly,bw,text,p,active,tone} of labels){
        round(c,lx,ly,bw,22,6,active?'#e0f2ff':'#132221ed');
        c.fillStyle=active?'#162323':tone;
        c.fillText(text,lx+7.5,ly+11.4);
        buttons.push([lx,ly,bw,22,p]);
      }
    }else{
      for(const place of names){
        const xx=x(place.x),zz=y(place.z);
        if(xx<0||xx>width||zz<0||zz>height||Math.hypot(px-xx,py-zz)<15)continue;
        circle(c,xx,zz,2.6,GROUPS[place.group][2],'#132220');
      }
    }
    for(const peer of social.getPeers()){
      if(peer.indoor||!Number.isFinite(peer.x))continue;
      const ax=x(peer.x),az=y(peer.z);
      circle(c,ax,az,small?5:7,peer.color,'#fff',1.5);
      if(!small){c.fillStyle='white';c.fillText(social.pitch.shirt(peer.id)||peer.name,ax+10,az);}
    }
    if(indoor.key||getDrone())circle(c,px,py,6,'#c5f2ff','#122323',2);
    else marker(c,px,py,-camera.rotation.y,small,locate.on?'#8ed4fc':'#f4fbff');
    if(!small){
      const len=[5,10,20,50,100,200,500].find(n=>n*k>37)||500;
      const yy=height-24;
      c.font='700 11px Manrope,sans-serif';c.fillStyle='#eff8e8';c.fillText(metres(len),22,yy-12);
      c.beginPath();c.moveTo(22,yy-3);c.lineTo(22,yy);c.lineTo(22+len*k,yy);c.lineTo(22+len*k,yy-3);stroke(c,'#e7f5e3',1.4);
    }
  }
  function snapshot(){
    if(!chart)return;
    const r=chart.getBoundingClientRect();
    w=r.width;h=r.height;
    // Read actual positions only on resize. The toolbar switches between a
    // top row and a right column, with additional space on notched screens.
    layout.exclusions=Array.from(chart.parentNode.querySelectorAll('.map-north,.cart-tools,.attrib'),el=>{
      const b=el.getBoundingClientRect();
      const x=b.left-r.left,y=b.top-r.top,bottom=b.bottom-r.top;
      if(el.classList.contains('cart-tools'))layout.tools={x,y,bottom,row:b.width>b.height};
      if(el.classList.contains('attrib'))layout.credit=h-y+4;
      return [x,y,b.right-r.left,bottom];
    });
    const bar=layout.tools;
    layout.right=bar.row||bar.bottom<(h-w)/2?0:w-bar.x+4;
    layout.top=bar.row?bar.bottom+4:0;
    layout.bottom=bar.row?layout.credit:0;
    if(layout.fitted)centre();else draw(chart);
  }
  function redraw(){if(chart)draw(chart);}
  const minScale=()=>clamp(Math.min((w-layout.right)/1460,(h-layout.top-layout.bottom)/1500),.1,1.45);
  function centre(point=null,zoom=null) {
    if(!layout)return;
    layout.fitted=!point;
    s=zoom??minScale();
    cx=point?.x??-17+layout.right*.5/s;
    cz=point?.z??188-(layout.top-layout.bottom)*.5/s;
    redraw();
  }
  function constrain(){
    layout.fitted=false;
    s=clamp(s,minScale()*.72,7);
    cx=clamp(cx,WALK.x0,WALK.x1);cz=clamp(cz,WALK.z0,WALK.z1);
  }
  function zoom(f,x=w/2,y=h/2){
    const prev=s;
    s=clamp(s*f,minScale()*.72,7);
    cx+=(x-w/2)*(1/prev-1/s);
    cz+=(y-h/2)*(1/prev-1/s);constrain();redraw();
  }
  function pick(u,v){
    for(let i=buttons.length-1;i>=0;i--){
      const [a,b,w,h,p]=buttons[i];
      if(a<=u&&a+w>=u&&b<=v&&b+h>=v)return p;
    }
    const x=cx+(u-w*.5)/s,z=cz+(v-h*.5)/s;
    for(const e of directory.structures){
      if(!e.places.length&&!e.spaces.length)continue;
      if(contains([x,z],e.building.footprint)&&!e.building.holes?.some(r=>contains([x,z],r))){
        return e.places[0]||site(e);
      }
    }
    const near=(filter||names).find(p=>dist(p,{x,z})*s<14);
    if(near)return near;
    for(let r=0;r<=10;r+=2)for(let i=0;i<12;i++){
      const a=x+r*Math.cos(i*TAU/12),b=z+r*Math.sin(i*TAU/12);
      if(canStand(a,b))return {id:'waypoint',name:'Dropped pin',x:a,z:b,arrive:{x:a,z:b,face:0},group:'landmark'};
    }
  }
  function mount(el,choose){
    unmount();
    chart=el;layout={fitted:true};selection=filter=null;
    snapshot();
    const watch=new ResizeObserver(snapshot);watch.observe(el);layout.watch=watch;
    const points=new Map();
    let moved=false,pinching=false;
    const at=e=>{const r=el.getBoundingClientRect();return {x:e.clientX-r.left,z:e.clientY-r.top};};
    el.addEventListener('wheel',e=>{
      e.preventDefault();const p=at(e);zoom(Math.exp(-clamp(e.deltaY,-180,180)*.0027),p.x,p.z);
    },{passive:false});
    el.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      el.setPointerCapture(e.pointerId);
      const p=at(e);
      points.set(e.pointerId,{...p,start:p});moved=false;pinching=points.size>1;
    });
    el.addEventListener('pointermove',e=>{
      const prev=points.get(e.pointerId);
      if(!prev)return;
      const p=at(e);p.start=prev.start;
      moved||=dist(p,prev.start)>4;
      if(points.size>1){
        const second=[...points.values()].find(o=>o!==prev);
        zoom(dist(p,second)/Math.max(1,dist(prev,second)),(p.x+second.x)/2,(p.z+second.z)/2);
      }else{
        cx-=(p.x-prev.x)/s;cz-=(p.z-prev.z)/s;
        constrain();redraw();
      }
      points.set(e.pointerId,p);
    });
    const up=e=>{
      if(!points.has(e.pointerId))return;
      points.delete(e.pointerId);
      if(!points.size&&!moved&&!pinching&&e.type==='pointerup'){const p=at(e);choose(pick(p.x,p.z));}
    };
    for(const evt of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(evt,up);
    el.addEventListener('keydown',e=>{
      if(e.code==='ArrowLeft')cx-=56/s;else if(e.code==='ArrowRight')cx+=56/s;
      else if(e.code==='ArrowUp')cz-=56/s;else if(e.code==='ArrowDown')cz+=56/s;
      else if(e.code==='Equal')zoom(1.45);else if(e.code==='Minus')zoom(1/1.45);
      else if(e.code==='Enter')choose(pick(w/2,h/2));else return;
      e.preventDefault();constrain();redraw();
    });
  }
  function unmount(){
    layout?.watch?.disconnect();
    chart=layout=selection=filter=null;
  }
  function select(p,pan=false){
    selection=p||null;
    if(!chart)return;
    const a=indoor.exit||player;
    layout.route=p?guide.way(a.x,a.z,p).line:null;
    if(p&&pan)centre(p,Math.max(s,.86));else redraw();
  }
  return {mount,unmount,centre,zoom,select,redraw,snapshot,origin,
    mini:()=>draw(mini(),true),here:()=>centre(origin(),1.65),
    filter:f=>{filter=f;redraw();},get view(){return {cx,cz,s};},get selected(){return selection;}};
}
export const site=e=>({id:'site-'+e.label,name:e.name,short:e.label,x:e.x,z:e.z,group:e.group,arrive:e.arrival,entry:e,sure:'guess'});
