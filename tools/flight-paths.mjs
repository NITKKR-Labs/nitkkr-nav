// Optional offline importer. Only local coordinates and rotations go into
// the tour. The video path, GPS record, compass bias and clip names stay out.
import {readFileSync,writeFileSync} from 'node:fs';
const data=readFileSync(process.argv[2],'utf8').trim().split(/\r?\n/);
const ids=[1,2,3,4,5,6,7,8,9,12,18,19,20,21];
const titles=['The main gate','Under the avenue','The academic core','Golden Jubilee','Along the main road','NIT Post','The north road','At the sports complex','From the playing fields','Above the flag lawn','The exam hall','Hostel loop','The western edge','Above the courtyards'];
const clip=new Map(ids.map((id,i)=>[id,{id,title:titles[i],path:[]}]));
for(const row of data.slice(1)){
  const [name,time,,lat,lon,alt,pitch,yaw]=row.split(',');
  const id=+name.slice(-4), track=clip.get(id);
  if(!track||!lat||!lon)continue;
  if(id===20 && +time>96)continue; // omit excursion away from campus
  const offset=id<9?-29:id===9?-2:id===12?7:-6;
  const ground=id<9?362:id===9?382:id===12?368:358.6;
  let angle=+yaw+offset;
  if(track.path.length && track.path.at(-1)[0]>=+time)continue; // ignore additional still contact-sheet samples
  if(track.path.length) {
    const prev=track.path.at(-1)[4];
    angle+=Math.round((prev-angle)/360)*360;
  }
  const point=[+time,(+lon-76.8165)*96536.704,Math.max(.95,+alt-ground),-(+lat-29.9478)*110851.546,angle,+pitch];
  if(point.every(Number.isFinite))track.path.push(point.map(v=>Math.round(v*100)/100));
}
for(const c of clip.values()){
 if(!c.path.length)throw Error('Missing shot '+c.id);
 const distances=c.path.map(([_,x,y,z],i,a)=>i?Math.hypot(x-a[i-1][1],z-a[i-1][3],y-a[i-1][2]):0);
 console.log(c.id,c.title,c.path.length,c.path.at(-1)[0],Math.round(Math.max(...distances))+' m max displacement');
}
writeFileSync('src/experience/tracks.json',JSON.stringify([...clip.values()])+'\n');
