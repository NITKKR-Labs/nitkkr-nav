import { FINISH as F } from '../things/paint.js';
import { kit, INK, STEEL, WHITE, BRICK, STONE, sRGB } from './kit.js';
import { both, plaques } from './parts.js';

export function flagBase(field,entry) {
  const k=kit(field), {draw,box,post}=k;
  // Three low steps carry the square footing of the 72-foot flag mast.
  entry.steps.forEach((r,i)=>{
    const y=i*entry.rise+.026;
    draw(WHITE,F.granite).post(0,0,r,r,y,y+entry.rise,36);
    draw(STONE,F.metal,.34).post(0,0,r+.007,r+.007,y+.018,y+.029,36,false);
    post(0,0,r,y+entry.rise);
  });
  box(0,.26,0,.922,.547,.932,WHITE,F.plaster,.581);
  box(0,.807,0,.771,.144,.786,STEEL,F.metal,.283);
  k.solid(0,0,.926,.937,.951);
  for(const s of both)for(const t of both)draw(INK,F.metal,.24).post(s*.319,t*.318,.031,.032,.939,1.031,6);
  for(const s of both){
    draw(STEEL,F.enamel).post(s*1.44,-.763,.024,.019,.184,2.718,7);
    box(s*1.44,2.501,-.691,.236,.204,.172,INK,F.enamel);
    k.face(s*1.44,2.529,-.595,.19,.16,WHITE,F.lamp,1.733);
    post(s*1.44,-.763,.091,2.683);
  }
  k.at(3.157,.137,-Math.PI/2,()=>{
    box(0,.018,0,1.933,.203,.663,STONE,F.tread);
    box(0,.218,0,1.698,1.61,.284,BRICK,F.brick);
    box(0,1.823,0,1.753,.082,.36,WHITE,F.granite);
    plaques(k,0,.451,.176,1.37,1.18,'flagPlaque',sRGB(0x634438));
    k.solid(0,0,1.767,.412,1.914);
  });
  return k.asThing();
}
