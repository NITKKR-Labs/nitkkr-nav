// Walkable venues keep the outdoor physics, player coordinates and room
// channel. A friend in the audience can still see a visitor enter the doors.
import {hallSpots,JUBILEE_HALL} from '../campus/architecture/hall-layout.js';
import {courtPoint} from '../campus/architecture/sports-layout.js';

const hall=hallSpots();
export function hallDepth(p) {
  const a=courtPoint(JUBILEE_HALL,p.x,p.z);
  if(Math.abs(a.x)>8.98||a.z>0||a.z< -26.6||p.y>=7.82)return 0;
  return Math.min(1,-a.z/2.45);
}
export function venueFor(entry,space){
  if(entry.label==='A28'&&space==='theatre'){
    return {
      start:hall.aisle,subtitle:'Jubilee Hall · 450 seats',inside:pos=>{
        const a=courtPoint(JUBILEE_HALL,pos.x,pos.z);
        return Math.abs(a.x)<10.42&&a.z<1.13&&a.z> -28.4;
      },
      points:[{...hall.aisle,title:'Go on stage',next:hall.stage,radius:2.85},
        {...hall.stage,title:'Return to the aisle',next:hall.aisle,radius:3.19}],
    };
  }
  return null;
}

