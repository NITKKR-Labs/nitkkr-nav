// Original student ephemera printed into spare tiles on the room's existing
// notice atlas. These are decorative illustrations, not event announcements.
function draw(ctx,id){
  ctx.scale(512/244,128/318);
  const paper='#f1e6c5',navy='#132b43',red='#dd5533',teal='#267773',sand='#f3b755';
  const box=(x,y,w,h,ink)=>{ctx.fillStyle=ink;ctx.fillRect(x,y,w,h);};
  const say=(text,x,y,max,size,ink=paper,weight=800)=>{
    ctx.fillStyle=ink;ctx.font=weight+' '+size+'px Manrope, sans-serif';
    ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.fillText(text,x,y,max);
  };
  const circle=(x,y,r,color)=>{
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  };
  const stroke=(x,y,u,v,width,ink)=>{
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.lineWidth=width;ctx.strokeStyle=ink;ctx.stroke();
  };
  const edge=()=>{ctx.lineWidth=5;ctx.strokeStyle=paper;ctx.strokeRect(6,6,232,306);};
  box(0,0,244,318,paper);
  if(id==='fest'){
    box(4,4,236,310,navy);
    for(let j=0;j<2;j++)for(let i=0;i<19;i++){
      ctx.beginPath();
      ctx.ellipse(122,154,34+i*2.38,89-i*2.21,Math.PI*(i/18)+j,0,2*Math.PI);
      ctx.strokeStyle=j===1?sand:teal;ctx.lineWidth=1.67;ctx.stroke();
    }
    say('TECHSPARDHA',15,55,214,41);say('NIT  KURUKSHETRA',17,283,184,14,sand);
    for(let i=0;i<5;i++)box(17+i*41,293,28,2,paper);
    edge();
  }else if(id==='music'){
    box(4,4,236,310,'#b63837');
    say('CONFLUENCE',15,276,217,51);say('KURUKSHETRA',19,296,151,12,sand);
    for(let i=0;i<3;i++){
      const x=84+i*36,y=84+i*36;
      circle(x,y,65,[teal,sand,navy][i]);
      for(let d=0;d<11;d++){
        ctx.beginPath();ctx.arc(x,y,23+d*3.2,0,Math.PI*2);ctx.lineWidth=1.1;ctx.strokeStyle=paper;ctx.stroke();
      }
      circle(x,y,18,red);circle(x,y,6,paper);
    }
    edge();
  }else if(id==='sun'){
    box(6,6,232,306,'#d3d2ba');
    circle(148,115,79,red);
    for(let j=0;j<8;j++)for(let i=0;i<228;i+=2){
      const y=144+j*12+19*Math.sin(i*.0194+j*2.3)+6*Math.sin(i*.057+j*.79);
      box(8+i,y,2.1,256-y,['#b89963','#9e6748','#7e6246','#394e5b','#276353',teal,'#25474a',navy][j]);
    }
    say('शिवालिक',21,290,108,29,navy,600);
    say('SHIVALIK',155,290,62,13,navy);
  }else if(id==='track'){
    box(4,4,236,310,teal);
    for(let j=0;j<6;j++){
      ctx.beginPath();ctx.moveTo(16,224-j*11);ctx.arc(111,135,89-j*11,Math.PI*.5,-Math.PI*.5,true);
      ctx.strokeStyle=paper;ctx.lineWidth=4;ctx.stroke();
    }
    say('CITIUS',14,67,143,53,sand);say('ANNUAL SPORTS',16,277,197,21);
    say('M E E T',17,296,124,12);edge();
  }else{
    box(10,9,223,301,'#e8e4d4');box(12,16,219,37,navy);
    say('WEEKLY PLAN',21,42,193,22);
    for(let j=0;j<9;j++){
      stroke(12,69+j*24,230,69+j*24,1.5,'#737a78');
      say(j+8,15,62+j*24,19,9,navy);
    }
    for(let i=0;i<5;i++){
      const x=39+i*38;
      say(['M','T','W','T','F'][i],x+9,65,22,11,navy);
      for(let j=0;j<8;j++){
        if((j*11+i*3)%8<2||j===4)continue;
        const h=(j*3+i)%4,ink=[teal,sand,'#88432e',navy][h];
        box(x,73+j*24,33,16,ink);
        say(['LAB','LHC','LIB','NCC'][h],x+5,85+j*24,22,10,h===1?navy:paper);
      }
    }
    for(let j=0;j<3;j++)stroke(19,277+j*10,222,277+j*10,.61,'#747f81');
  }
}
const kinds=new Map();
export function poster(id){
  if(!kinds.has(id))kinds.set(id,{name:id,draw:ctx=>draw(ctx,id)});
  return kinds.get(id);
}

