// Clip 0018 opens squarely on the Examination Hall and continues over its
// roof. The entrance, drums, parapet, tufts and roof vents follow that pass.
// Window counts down the sides are interpolated from the mapped length.
import { FINISH as F } from '../things/paint.js';
import { kit, rad, rect, WHITE, INK, GLASS, STEEL, STONE, sRGB, tone } from '../architecture/kit.js';
import { CEMENT, both, drain, festival, plaques, roof, roundLight, tussock } from '../architecture/parts.js';

const lime=sRGB(0xe7cbac), ochre=sRGB(0xd6aa78), ruddle=sRGB(0xa9443e);
const lightGrey=sRGB(0xd2d1c4);

export function examination(field) {
  const k=kit(field);
  const { at, draw, box, face, pass, solid, windowBay, sign }=k;
  at(135.87,48.27,-rad(9.22),()=>{
    pass(0,19.58,24,5.12);
    box(0,0,-.73,21.17,9.32,37.16,ruddle,F.brick);
    solid(0,17.57,21.18,.62,9.4);
    box(0,0,17.78,10.87,9.37,.31,lime,F.plaster,.51);
    // Lower shadowed hall, poster windows and metal double doors.
    box(0,.09,17.956,10.468,4.21,.14,tone(ochre,.7),F.cement,.31);
    box(0,.001,19.41,6.69,.294,2.91,CEMENT,F.slab,-1.38);
    solid(0,19.37,6.63,2.84,.294);
    k.steps(-.66,20.85,5.31,3,.098,.35,CEMENT);
    draw(CEMENT,F.cement,.38).quad([2.03,.019,22.57],[3.319,.019,22.57],[3.319,.304,20.845],[2.03,.304,20.845]);
    k.door(0,.282,18.022,1.934,2.431,lightGrey,.49);
    for(const i of both){
      windowBay(i*2.224,.31,18.024,2.456,2.791,{colour:lightGrey,hood:0,pattern:1,pane:tone(GLASS,.56)});
      windowBay(i*4.15,.4,18.014,1.23,3.62,{colour:lightGrey,hood:0,pattern:1});
      sign('campusPosters',i*2.615,1.354,18.16,.566,.847,false);
      sign('notice',i*1.654,1.195,18.161,.88,.616,false);
      box(i*1.146,.47,18.171,.058,2.605,.04,WHITE);
    }
    windowBay(0,2.718,18.032,2.162,.417,{colour:lightGrey,hood:0});
    // Open steel window casements flanking the entry.
    for(const i of both){
      for(const y of [1.23,3.27,6.43]){
        at(i*4.37,18.192,i*1.124,()=>{
          box(0,y,0,.052,1.23,.042,WHITE);
          box(i*.784,y,0,.052,1.23,.042,WHITE);
          box(i*.392,y,0,.8,.055,.045,WHITE);
          box(i*.392,y+1.178,0,.8,.055,.045,WHITE);
          face(i*.392,y,0,.75,1.22,STEEL,F.net,.145);
        });
      }
    }
    // Full-height round brick stair towers with worn plinth courses.
    for (const i of both) {
      const x=i*7.627,z=17.95;
      draw(ruddle,F.brick).post(x,z,2.98,2.98,.033,9.304,32);
      draw(tone(ruddle,.65),F.brick).post(x,z,3.005,3.005,.01,.151,32,false);
      draw(sRGB(0x923833),F.cement,.37).post(x,z,3.016,3.016,9.11,9.302,32,false);
      k.post(x,z,2.984,9.3);
      for (const y of [2.04,5.516]) {
        at(x,z,i*1.21,()=>windowBay(0,y,2.947,.47,1.65,{hood:.105,pane:tone(GLASS,.44)}));
      }
    }
    // Square grid of tall white steel lights, concrete piers and a
    // horizontally projecting cream court canopy under the fascia.
    box(0,4.123,18.013,9.944,1.851,.193,lime,F.plaster,.42);
    windowBay(0,5.836,18.043,9.886,3.29,{hood:0,pattern:1,pane:sRGB(0x3f5457),lit:.182});
    for (let i=-5;i<=5;i++)box(i*.865,5.905,18.189,.047,3.142,.053,lightGrey);
    for(let j=0;j<=3;j++)box(0,5.96+j*.99,18.203,9.92,.064,.051,lightGrey);
    for (const i of both) {
      box(i*3.168,.003,19.664,.468,3.591,2.887,ochre,F.plaster,.38);
      solid(i*3.168,19.695,.495,2.869,3.67);
      box(i*3.185,4.17,18.63,.31,5.128,1.368,lime,F.plaster,.46);
      box(i*3.174,.054,21.109,.49,.222,.034,STONE,F.cement,.72);
      at(i*2.921,19.542,-i*Math.PI/2,()=>sign('notice',0,1.31,0,1.26,.836));
    }
    box(0,3.294,19.893,7.316,1.738,3.94,ochre,F.plaster,.39);
    plaques(k,0,3.393,21.902,7.003,1.521,'examination',STEEL,false);
    for(const i of both)roundLight(k,i*1.512,3.278,20.607);
    // Floor banded side details and deep shadows behind vertical piers.
    for(const i of both)at(i*10.592,-1.24,i*Math.PI/2,()=>{
      for(let j=0;j<9;j++) {
        const x=(j-4)*3.879;
        box(x-1.91,.0,.156,.344,9.31,.474,ruddle,F.brick);
        for(const h of [1.331,5.987])windowBay(x,h,.032,3.246,2.496,{colour:WHITE,pattern:1,hood:.334,lit:.19});
      }
      box(0,4.249,.091,36.188,.624,.203,lime,F.plaster,.43);
      drain(k,-16.968,9.39,.266);
      drain(k,15.706,9.39,.267);
    });
    // Flights 0012 at 01:26 and 0004 at 00:00. The rear faces the
    // ornamental basin. Six blind bays sit under one long cream fascia.
    at(0,-19.319,Math.PI,()=>{
      const pier=sRGB(0xa84944),red=sRGB(0x90393b);
      box(0,.026,.043,21.181,9.298,.091,red,F.brick);
      box(0,.031,.657,21.233,.058,1.553,CEMENT,F.tread,.424);
      box(0,9.26,.678,21.63,1.301,1.472,lime,F.plaster,.539);
      box(0,10.556,.696,21.637,.16,1.502,CEMENT,F.cement,.487);
      for(let i=-3;i<=3;i++){
        const x=3.431*i;
        box(x,.032,.637,.501,9.263,1.184,pier,F.plaster,.573);
        box(x,.081,.692,.503,.114,1.103,tone(pier,.69),F.cement,.343);
        solid(x,.627,.498,1.208,9.273);
        if(i===3)continue;
        draw(tone(red,.658),F.enamel).post(x+1.618,.165,.053,.057,4.098,9.327,7);
        box(x+1.618,3.987,.165,.256,.203,.219,tone(red,.757),F.enamel);
      }
      box(-8.456,2.047,.186,.742,.811,.211,INK,F.enamel);
      box(-8.456,2.111,.301,.621,.663,.044,CEMENT,F.enamel);
    });
    // Roof hovers over both cylinders, as in the older oblique photograph.
    box(0,9.259,.984,21.63,.847,40.914,lime,F.plaster,.56);
    roof(k,0,10.088,.999,21.655,40.932,lime,.406);
    for(const i of both) {
      for(let j=0;j<3;j++)box(i*7.553,10.289,12.448+j*1.399,5.77,.143,.312,STONE,F.cement,.71);
      drain(k,i*10.45,9.341,14.66);
    }
    for(let i=0;i<17;i++) {
      const x=Math.sin(i*3.074)*5.731+Math.sin(i)*.712,z=Math.cos(3.718*i)*7.681-.24*i;
      tussock(k,x,10.295,z,.136+(i%5)*.07);
    }
    draw(sRGB(0xbcb7ab),F.slab,3.15).flat([[-13.1,17.19],[12.36,17.19],[12.36,32.734],[-12.46,29.464]],.036);
    // A narrow toe of pink brick at the bottom of the forecourt.
    draw(sRGB(0xb88174),F.paver).flat(rect(0,21.93,10.6,.22),.041);
    festival(k,0,5.133,19.421,8.862,3.83);
  });
  return k.build();
}
