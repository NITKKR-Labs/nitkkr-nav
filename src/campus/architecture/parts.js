import { FINISH as F } from '../things/paint.js';
import { WHITE, GLASS, INK, STONE, STEEL, CREAM, sRGB, rect, ring, tone } from './kit.js';

export const both = [-1,1];
export const KOTA = sRGB(0x8c918a);
export const CEMENT = sRGB(0xb7b3a8);
export const RED = sRGB(0xb14535);
export const TIMBER = sRGB(0x8a5535);
export const GREEN = sRGB(0x567532);

// A few typical construction details recur from the older blocks to the
// round halls. Keep the scale, gutter silhouette and drip edges consistent.
export function roof(k, x, y, z, w, d, trim=CREAM, parapet=.42) {
  k.box(x,y,z,w+.21,.192,d+.21,trim,F.plaster,.58);
  k.draw(sRGB(0x858078),F.roof,.86).flat(rect(x,z,w,d),y+.196);
  if (parapet>0) for (const i of both) {
    const a=x+i*(w/2-.079), b=z+i*(d/2-.079);
    k.box(a,y+.19,z,.16,parapet,d,trim,F.cement,.57);
    k.box(x,y+.19,b,w-.32,parapet,.16,trim,F.cement,.62);
    k.box(a,y+.184+parapet,z,.22,.056,d+.1,CEMENT,F.cement,.51);
    k.box(x,y+.184+parapet,b,w-.22,.056,.22,CEMENT,F.cement,.51);
  }
}

export function roofTank(k, x, y, z, r=.65, c=INK) {
  k.box(x,y,z,r*2.5,.24,r*2.5,STONE,F.cement,.42);
  k.draw(c,F.enamel).post(x,z,r,r,y+.24,y+.24+r*2.1,10);
  k.draw(c,F.enamel).post(x,z,r,r*.55,y+.24+r*2.1,y+.24+r*2.3,10);
  k.draw(c,F.enamel).post(x,z,r*.42,r*.42,y+.24+r*2.3,y+.24+r*2.41,10);
  for(let i=0;i<4;i++)k.draw(tone(c,1.18),F.enamel).post(x,z,r*1.04,r*1.04,y+.32+i*r*.61,y+.366+i*r*.61,10,false);
  k.draw(WHITE,F.metal,.2).post(x+r+.08,z,.042,.042,y+.18,y+.24+r*2.11,5);
  k.box(x+r,y+.16+r*2.11,z,.33,.08,.077,WHITE);
}

export function drain(k,x,y,z,colour=STONE) {
  k.draw(colour,F.metal,.17).post(x,z+.09,.064,.064,.18,y,7);
  for(let at=.4;at<y;at+=3.03) k.box(x,at,z+.081,.154,.045,.16,STEEL,F.metal,.51);
  k.draw(colour,F.metal,.27).tube([x,.32,z+.09],[x,.08,z+.24],.066,6);
}

export function pillar(k,x,z,y,h,w,colour=CREAM) {
  k.box(x,y,z,w,h,w,colour,F.plaster,.32);
  k.box(x,y,z,w+.082,.145,w+.082,STONE,F.cement,.67);
  k.box(x,y+h-.145,z,w+.12,.145,w+.12,colour,F.plaster,.2);
  k.solid(x,z,w,w,h);
}

export function screen(k,x,y,z,w,h,material=STEEL,spacing=.08) {
  k.box(x,y,z,w,.036,.046,material,F.enamel);
  k.box(x,y+h,z,w,.042,.056,material,F.enamel);
  k.face(x,y,z,w,h,material,F.net,spacing);
  for (const s of both) k.box(x+s*w/2,y,z,.038,h,.039,material,F.enamel);
}

export function railing(k,ax,az,bx,bz,base=0,high=.94,mat=STEEL,mesh=false) {
  const w=Math.hypot(ax-bx,az-bz), count=Math.ceil(w/2.18);
  k.at((ax+bx)/2,(az+bz)/2,Math.atan2(az-bz,bx-ax),()=>{
    for (let i=0;i<=count;i++)k.draw(mat,F.metal,.19).post(w*(i/count-.5),0,.027,.027,base,base+high,5);
    for (const t of [.13,.53,.995]) k.draw(mat,F.enamel).tube([-w/2,base+high*t,0],[w/2,base+high*t,0],t>.9?.034:.021,5);
    if (mesh) k.face(0,base+.09,0,w,high-.11,mat,F.net,.066);
  });
}

// Low grass on the screed in the exam-hall roof sequence.
export function tussock(k,x,y,z,r=.28,colour=sRGB(0xb19a60)) {
  for(let i=0;i<11;i++) {
    const a=i*2.41+x, u=Math.cos(a)*r,v=Math.sin(a)*r,h=r*(.9+i%5*.16);
    k.draw(tone(colour,.63+i%5*.16),F.leaf).quad(
      [x+v*.19,y,z-u*.19],[x-v*.19,y,z+u*.19],
      [x+u*.94,y+h,z+v*.94],[x+u*.55+v*.19,y+h*.61,z+v*.55-u*.19]);
  }
}

export function plaques(k,x,y,z,w,h,sign,c=INK,lit=false) {
  k.box(x,y-.038,z,w+.08,h+.075,.128,c,F.metal,.08);
  k.sign(sign,x,y,z+.074,w,h,lit);
}

export function roundBench(k,x,z,r=1.52) {
  const rim=ring(x,z,r,18), inset=ring(x,z,r-.54,18);
  k.draw(CEMENT,F.cement,.68).prism(ring(x,z,r-.09,18),.008,.32);
  k.draw(WHITE,F.cement,.28).prism(rim,.32,.463,false);
  k.draw(WHITE,F.granite).flat(rim,.463,[inset]);
  k.draw(sRGB(0x704132),F.cement,.4).flat(inset,.327);
  k.post(x,z,r-.45,.52);
  for(let i=0;i<9;i++){
    const t=2*Math.PI*i/9;
    k.seat(x+Math.sin(t)*(r-.257),.463,z+Math.cos(t)*(r-.257),t+Math.PI);
  }
}

export function bench(k,x,z,y=0,w=1.92,paint=TIMBER) {
  for(const i of both){
    k.box(x+i*(w/2-.265),y,z,.092,.411,.51,INK,F.metal,.23);
    k.box(x+i*(w/2-.265),y+.37,z-.248,.052,.49,.062,INK,F.metal,.17);
  }
  for(let i=0;i<3;i++) {
    k.box(x,y+.407,z-.139+i*.163,w,.059,.149,paint,F.timber);
    k.box(x,y+.531+i*.127,z-.21,w,.109,.053,paint,F.timber);
  }
  k.solid(x,z,w,.53,y+.87);
  const n=Math.max(1,Math.floor(w/.63));
  for(let i=0;i<n;i++)k.seat(x+w*((i+.5)/n-.5),y+.466,z+.033);
}

export function table(k,x,z,w=1.37,colour=TIMBER) {
  k.box(x,.713,z,w,.083,.725,colour,F.timber);
  for (const i of both) {
    k.box(x+i*w*.34,0,z,.09,.72,.68,INK,F.metal,.34);
    k.box(x+i*w*.34,.079,z,.08,.08,2,INK,F.metal,.26);
    k.box(x,.431,z+i*.799,w+.14,.068,.37,colour,F.timber);
    for(const j of both)k.seat(x+j*w*.247,.499,z+i*.799,i>0?0:Math.PI);
    for(const j of both) k.box(x+j*w*.34,.08,z+i*.79,.068,.36,.08,INK,F.metal,.26);
  }
  k.solid(x,z,w,1.93,.79);
}

// A square ceiling cassette with a shaded interior and white ring.
export function roundLight(k,x,y,z,lit=true) {
  k.draw(STEEL,F.metal,.07).post(x,z,.214,.24,y-.028,y,12);
  k.draw(WHITE,F.lamp,1.75).flat(ring(x,z,.177,12),y-.032);
  if(lit) k.m.light([x,y-.058,z],{colour:[1,.88,.73],power:.45,reach:6,bare:false});
}

export function festival(k,x,y,z,w,h,colour=sRGB(0xffd684)) {
  k.face(x,y,z,w,h,colour,F.strings);
}
