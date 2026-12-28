// Relative proportions used by the clothing and ground-contact solvers.
export const compactFit=Object.freeze({
  scale:.925,width:.961,profile:Object.freeze([-.62,-.36,.25,.14]),
});

// Quiet base colours with one accent per outfit. These are combinations
// of the very same cuts available in the wardrobe.
const sets=[
  // shirt, cut, bottom dye, two options for the top
  [6,0,0,'#e7ded1','#d0b897'],[6,0,1,'#283039','#662f3a'],
  [6,1,3,'#e8e2d4','#202a30'],[6,1,4,'#243044','#5e3238'],
  [0,1,5,'#4a555e','#234640'],[0,0,0,'#a04c3d','#839689'],
  [7,0,2,'#627e96','#515e58'],[7,0,1,'#444a3c','#493136'],
  [7,3,5,'#344d65','#805a46'],[4,2,2,'#728075','#b1a395'],
  [4,0,0,'#703444','#d6c8b9'],[4,1,7,'#253c55','#d5c8ad'],
  [3,0,0,'#72323e','#253551'],[3,0,2,'#314d3d','#6c313a'],
  [1,3,5,'#21334c','#794237'],[1,0,0,'#294b43','#814650'],
  [5,0,0,'#324753','#763f3d'],[5,3,2,'#374c45','#695751'],
  [2,2,2,'#365473','#326462'],[2,2,7,'#762e3d','#2e344c'],
  [0,0,1,'#2a302b','#743e56'],[7,3,3,'#cbbaa3','#7f91a7'],
];
const skirts=[[7,4,2,'#75899e','#724942'],[0,4,6,'#e6dcd1','#ae938e'],[6,4,7,'#243041','#ebe0ca']];

export function ensemble(body,choice,variation){
  const options=body&&choice>.906?skirts:sets;
  const set=options[Math.floor(options.length*(choice*1.919%1))];
  return {shirt:set[0],pants:set[1],bottom:set[2],color:set[variation<.5?3:4]};
}
