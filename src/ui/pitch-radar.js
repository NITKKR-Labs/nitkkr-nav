import {FOURS} from '../activities/fours.js';

// The attacking goal is always at the top, even for the second team.
// Coordinates are pitch-local. No campus positions or GPS are involved.
export function pitchRadar(canvas){
  const pen=canvas.getContext('2d');
  if(!pen)return ()=>{};
  const x=canvas.width*.5,y=canvas.height*.5;
  const light='#ffffff96';
  return data=>{
    canvas.hidden=!data;
    if(!data)return;
    const {s,index,receiver,calls,facing}=data;
    const flip=s.players[index].team===1?-1:1;
    const u=p=>x+(p.x-FOURS.x)*5.82*flip;
    const v=p=>y+(p.z-FOURS.z)*5.82*flip;
    pen.clearRect(0,0,canvas.width,canvas.height);
    pen.beginPath();pen.lineWidth=2.35;pen.strokeStyle=light;
    pen.rect(29,26,232,256);pen.moveTo(29,y);pen.lineTo(261,y);
    pen.moveTo(x+31,y);pen.arc(x,y,31,0,Math.PI*2);
    for(const a of [-1,1]){
      pen.rect(x-17,y+128*a,34,9*a);
      pen.rect(x-57,y+128*a,114,-32*a);
    }
    pen.stroke();
    function dot(p,r,c,border,width){
      pen.beginPath();pen.arc(u(p),v(p),r,0,Math.PI*2);pen.fillStyle=c;
      pen.fill();
      if(width){pen.strokeStyle=border;pen.lineWidth=width;pen.stroke();}
    }
    // The marked runner comes from the same decision as the kick.
    // Both the route and the request pulses stay readable without colour.
    const runner=s.players[receiver];
    if(runner&&s.owner===index){
      pen.beginPath();pen.setLineDash([9,7]);pen.lineWidth=4;
      pen.strokeStyle='#ffe7a6';pen.moveTo(u(s.ball),v(s.ball));pen.lineTo(u(runner),v(runner));
      pen.stroke();pen.setLineDash([]);
      dot(runner,15,'#071f25','#ffe7a6',4);
    }
    // In first person the camera turns independently of the player.
    // Leave the pitch fixed and turn the mint tick on the viewer's dot.
    if(Number.isFinite(facing)){
      const me=s.players[index],cx=u(me),cy=v(me);
      const dx=flip*Math.sin(facing),dy=flip*Math.cos(facing);
      pen.beginPath();
      pen.moveTo(cx+27*dx,cy+27*dy);
      pen.lineTo(cx+11*dx-10*dy,cy+11*dy+10*dx);
      pen.lineTo(cx+11*dx+10*dy,cy+11*dy-10*dx);
      pen.closePath();
      pen.fillStyle='#baffeb';pen.fill();
      pen.strokeStyle='#071f25';pen.lineWidth=2.7;pen.stroke();
    }
    for(const p of s.players){
      const age=s.time-calls?.[p.id];
      if(age>=0&&age<1.44&&p.team===s.players[index].team&&p.id!==index){
        const pulse=age*2.1%1;
        pen.beginPath();pen.lineWidth=5;
        pen.strokeStyle='rgba(180,255,210,'+(.97-.58*pulse)+')';
        pen.arc(u(p),v(p),14+10*pulse,0,Math.PI*2);pen.stroke();
      }
      const self=p.id===index;
      dot(p,self?11:8.4,p.team?'#ffad50':'#65b7ff',self?'#d0fff0':'#071f25',self?5.1:2.6);
    }
    dot(s.ball,6.8,'#fff8eb','#293630',2);
  };
}
