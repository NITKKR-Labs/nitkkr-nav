// Network gestures carry the move ID and start time only. A phrase lasts
// eight counts on the rehearsal clock, followed by the existing four-count rest.
export const STEPS=Object.freeze([
  ['slide','Slide'],['sidestep','Side step'],['house','House'],
  ['salsa','Salsa'],['robot','Robot'],['runningman','Running man'],
  ['twist','Twist'],['swing','Swing'],['uprock','Uprock'],
  ['samba','Samba'],['rumba','Rumba'],['jazz','Jazz'],
  ['belly','Belly dance'],['groove','Groove'],['northspin','Soul spin'],
  ['macarena','Macarena'],['ymca','YMCA'],['gangnam','Gangnam'],
  ['chicken','Chicken'],['silly','Silly dance'],['thriller','Thriller'],
  ['thriller2','Thriller II'],['footwork','Floor steps'],['flair','Flare']
].map(([id,label],slot)=>Object.freeze({id,label,dance:true,seconds:6.4,slot})));
export const rate=30,frames=1+Math.round(rate*STEPS[0].seconds);
export const chain=['pelvis','spine_01','spine_02','spine_03','neck_01','Head',
  ...['l','r'].flatMap(s=>['clavicle','upperarm','lowerarm','hand','thigh','calf','foot','ball'].map(b=>b+'_'+s))];
// Translation, two grip weights and local joint rotations.
export const channels=5+chain.length*4;
