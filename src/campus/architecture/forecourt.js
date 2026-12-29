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
  const top=.026+entry.steps.length*entry.rise;
  box(0,top-.01,0,.736,.081,.736,WHITE,F.enamel);
  draw(WHITE,F.enamel).post(0,0,.267,.246,top+.061,.932,12);
  post(0,0,.273,.932);
  for(const s of both)for(const t of both)draw(STEEL,F.metal,.24).post(s*.284,t*.284,.029,.028,top+.069,top+.126,6);
  // Flight 12 at 00:18 resolves a pair of angled arms fixed to
  // the mast, and a red plaque set diagonally against the lower step.
  draw(WHITE,F.enamel).post(0,0,.257,.257,1.827,1.923,12,false);
  for(const s of both){
    const x=s*1.247;
    draw(WHITE,F.enamel).tube([s*.203,1.868,0],[x,2.416,0],.039,7);
    draw(STEEL,F.alloy,.33).post(x,0,.031,.026,2.414,2.571,6);
    box(x,2.541,0,.293,.184,.104,INK,F.enamel);
    box(x,2.566,.054,.256,.132,.012,WHITE,F.lamp,1.733);
  }
  k.at(3.081,1.091,-1.906,()=>{
    box(0,.018,0,1.933,.203,.663,STONE,F.tread);
    box(0,.218,0,1.698,1.61,.284,BRICK,F.brick);
    box(0,1.823,0,1.753,.082,.36,WHITE,F.granite);
    plaques(k,0,.451,.176,1.37,1.18,'flagPlaque',sRGB(0x634438));
    k.solid(0,0,1.767,.412,1.914);
  });
  return k.asThing();
}
