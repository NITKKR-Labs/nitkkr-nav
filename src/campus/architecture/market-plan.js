// Local survey grid in metres. The front is +z. The tender gives 328 ft²
// per standard shop, 671 ft² for the two larger ones. The standard gross
// bay here is 3.374 × 9.1m, with two adjacent units for food and groceries.
const yaw=8.3*Math.PI/180;
const c=Math.cos(yaw),s=Math.sin(yaw);
export const marketPlan={
  x:151.77,z:-108.95,turn:-yaw,bay:47.234/14,floor:.276,level:4.108,
  // Source observations and inferences are distinguished in architecture.md.
  stalls:[
    [0,2,'pizza'],[2,1,'tailor'],[3,1,'fruitStore'],[4,1,'printShop'],
    [5,1,'medical'],[6,1,'photo'],[7,1,'market'],[8,1,'sbiStair'],
    [9,1,'atm'],[10,1,'salon'],[11,1,'sweetShop'],[12,2,'grocery']
  ]
};
export const centreOf=(i,n=1)=>marketPlan.bay*(i+.5*n-7);
export function marketPoint(x,z,y=0){
  return [marketPlan.x+c*x-s*z,marketPlan.z+s*x+c*z,y];
}
export const stair={
  x:centreOf(8),gap:marketPlan.bay*.5-.087,
  lane:.789,front:2.809,back:-1.227,landing:-3.098,
  half:(marketPlan.floor+marketPlan.level)/2,steps:11
};
export function marketEntrances(){
  const y=marketPlan.level;
  return [
    [centreOf(4),.54,y,'postal','post-office','Visit the post office',2.715],
    [centreOf(10),.54,y,'bank','sbi','Visit the bank',2.715],
    [centreOf(0,2),.818,marketPlan.floor,'cafe','market','Dine at the market',2.31]
  ].map(([u,v,y,space,destination,title,radius])=>{
    const [x,z]=marketPoint(u,v);
    return {x,y,z,space,level:y>1?1:0,destination,title,radius};
  });
}
