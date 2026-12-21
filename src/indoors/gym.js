// Window grilles, flooring, mats and equipment finishes follow the public
// tour. Station spacing, machine models and game interactions are virtual.
import {PlaneGeometry} from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {paint,steel,fabric,glass,emit,rubber,right,pi} from './kit.js';
import {notice,cooler} from './props.js';
const black='#242627',carbon='#303134',rubberBlack='#292a2d',silver='#c0c5c8',chrome='#cbd2d2';
const yellow='#efb829',blue='#467cba',white='#e7e8e0',ink='#172130',red='#b0382a',shade='#596065';
const both=[-1,1];

export function campusGym(k){
  const {box,bounds:{z0:north,z1:south,x1:a},sign,context}=k;
  const stations=[
    {x:2.711,z:1.415,height:.024,yaw:0,kind:'jacks'},
    {x:2.685,z:-2.714,height:.024,yaw:0,kind:'squat'},
    {x:-2.651,z:-3.57,height:2.18,yaw:0,kind:'pullup'}
  ];
  k.stations=stations;
  for(const station of stations){
    const {x,z,kind}=station;
    k.action(x,z+(kind==='pullup'?.476:0),'Start gym circuit',()=>
      context.activities.start('circuit',{space:context.key,first:kind,stations,free:context.free}),1.788,'Activity');
  }
  mirror(k,north+.158);
  trainingRack(k,stations[2]);
  exerciseMat(k,stations[0],blue);
  exerciseMat(k,stations[1],'#3d9eb1');
  exerciseMat(k,{x:4.998,z:-2.574},'#b26c86',true);
  for(const [x,z] of [[-4.921,.227],[-2.192,.324],[-4.921,3.278],[-2.192,3.43]])
    machine(k,x,z,z>1,x<-3);
  freeWeights(k,2.419,north+.907);
  benchPress(k,-5.343,-5.511);
  bike(k,5.282,1.51);
  for(const x of [2.314,3.72,5.158])treadmill(k,x,5.014);
  cooler(k,-a+.591,south-1.46,right);
  notice(k,-3.331,south-.154,pi,'GYMNASIUM');
  // Two low shelves for shoes, straps and bottles.
  const sx=4.71;
  for(let i=0;i<3;i++)box(sx,.084+i*.292,south-.446,2.519,.039,.549,shade);
  for(let i=-2;i<=2;i++)box(sx+i*.612,.38,south-.446,.021,.61,.55,ink);
  k.obstacle(sx,south-.446,2.53,.56,0,true,.699,.35);
  for(let i=-2;i<=1;i++)for(const s of both){
    const x=sx+.612*(i+.49)+s*.098,z=south-.446+k.rng()*.088,y=i&1?.142:.434;
    k.oval(x,y,z,.146,.084,.312,white,paint);
    k.oval(x,y+.044,z+.036,.143,.125,.279,i===1?'#983731':ink,fabric);
    k.oval(x,y+.095,z+.089,.102,.041,.109,black,paint);
  }
  bottle(k,4.321,.702,south-.49,blue);
  bottle(k,4.606,.702,south-.49,red);
  sign(-3.304,2.427,south-.18,pi,1.616,'RETURN WEIGHTS',ink,white,.241);
}

function bottle(k,x,y,z,color){
  k.tube(x,y+.121,z,.047,.242,color,paint);
  k.form('bowl',x,y+.239,z,.088,.046,.088,color,paint,false,0,pi);
  k.tube(x,y+.261,z,.033,.03,black,paint);
  k.tube(x,y+.145,z,.048,.014,white,paint);
}

function exerciseMat(k,{x,z},colour,rolled=false){
  k.box(x,.013,z,1.005,.024,2.084,colour,fabric);
  for(const side of both)k.box(x+side*.469,.026,z,.008,.001,2.021,white,paint);
  if(rolled){
    k.tube(x,.128,z-.879,.134,1.011,colour,paint,0,right);
    for(const side of both){
      k.tube(x+side*.508,.128,z-.879,.093,.009,ink,paint,0,right);
      k.tube(x+side*.515,.128,z-.879,.071,.01,colour,paint,0,right);
      k.tube(x+side*.522,.128,z-.879,.035,.01,black,paint,0,right);
    }
  }
}

// A single reflected camera for the bank of mirrors. A shadow-map draw
// is never triggered recursively from a mirror. Keep linear HDR values
// until the main camera resolves both images through the same lens.
function mirror(k,z){
  const {phone,renderer,social,camera}=k.context;
  const wide=9.663,high=2.106,y=1.61,sections=7;
  k.box(0,y,z,wide+.166,high+.161,.073,shade,steel);
  k.box(0,y,z+.036,wide,high,.024,'#819193',glass);
  for(const s of both){
    k.box(0,y+s*(high+.06)*.5,z+.063,wide+.124,.047,.071,chrome,steel);
    k.box(0,y+s*(high+.072)*.5,z+.102,wide+.144,.019,.011,white);
  }
  for(let i=0;i<=sections;i++){
    const x=wide*(i/sections-.5);
    k.box(x,y,z+.093,.014,high+.021,.018,silver,steel);
    for(const s of both)k.box(x,y+s*.961,z+.112,.036,.058,.022,shade,steel);
  }
  const hdr=renderer.getContext().getExtension('EXT_color_buffer_float')||renderer.getContext().getExtension('EXT_color_buffer_half_float');
  if(!hdr)return;
  const surface=new PlaneGeometry(wide,high);
  const shader={
    name:'Studio mirrors',
    uniforms:{...Reflector.ReflectorShader.uniforms,tWear:{value:null}},
    vertexShader:`
      uniform mat4 textureMatrix;
      varying vec4 projected;
      varying vec2 pane;
      void main(){
        projected=textureMatrix*vec4(position,1.);
        pane=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D tDiffuse,tWear;
      varying vec4 projected;
      varying vec2 pane;
      void main(){
        vec2 uv=pane*vec2(7.,1.);
        vec3 wear=texture2D(tWear,pane*vec2(5.481,1.291)).rgb;
        float edge=1.-smoothstep(.001,.021,.5-max(abs(fract(uv.x)-.5),abs(pane.y-.5)));
        float stain=smoothstep(.534,.766,wear.b);
        float grit=mix(.027,.081,stain)+.193*edge;
        vec2 samplePoint=projected.xy/max(.00001,projected.w);
        samplePoint.x+=.00032*sin(uv.y*2.+floor(uv.x)*4.);
        vec3 c=texture2D(tDiffuse,samplePoint).rgb;
        gl_FragColor=vec4(c*vec3(.794,.854,.82)*(1.-grit)+grit*vec3(.271,.298,.309),.4);
      }`
  };
  const wall=new Reflector(surface,{textureWidth:phone?392:896,textureHeight:phone?440:576,
    clipBias:.001,shader,multisample:0});
  wall.material.uniforms.tWear=k.uniforms.tFacade;
  wall.name='Gym mirror';
  wall.position.set(0,y,z+.069);
  const reflect=wall.onBeforeRender;
  let last=-Infinity;
  wall.onBeforeRender=function(...args){
    if(args[2]!==camera)return;
    const now=performance.now();
    if(phone&&now-last<28)return;
    last=now;
    const draw=()=>reflect.apply(this,args);
    if(social.forMirror)social.forMirror(draw);else draw();
  };
  k.group.add(wall);
}

function weights(k,x,y,z,s,heavy=true){
  const {tube}=k;
  const n=heavy?4:2;
  for(let i=0;i<n;i++){
    const u=x+s*i*.056,r=.198-(i===3?.038:0);
    tube(u,y,z,r,.052,carbon,paint,0,right);
    tube(u+s*.024,y,z,r*.9,.008,rubberBlack,paint,0,right);
    tube(u+s*.029,y,z,.058,.012,shade,steel,0,right);
    if(i===n-1){
      for(let j=0;j<4;j++) {
        const angle=j*right+.831;
        tube(u+.033*s,y+r*.634*Math.sin(angle),z+r*.634*Math.cos(angle),r*.145,.011,'#151819',paint,0,right);
      }
    }
  }
}
function trainingRack(k,{x,z,height:h}){
  const {box,tube,line}=k;
  for(const s of both) {
    const foot=x+s*.823;
    k.obstacle(foot,z-.24,.112,1.24,0,true,h,h/2);
    box(foot,.062,z-.251,.14,.117,1.577,carbon,paint);
    for(const d of both)box(foot,.068,z-.243+d*.764,.16,.131,.063,black);
    box(foot,h*.5,z-.576,.107,h,.123,carbon,paint);
    box(foot,h*.5,z,.089,h,.096,silver,steel);
    for(let j=0;j<19;j++){
      const y=.435+j*.082;
      tube(foot,y,z+.048,.012,.006,black,paint,0,0,right);
    }
    for(const y of [.139,h-.04])box(foot,y,z-.295,.102,.122,.732,carbon);
    line(foot,h-.372,z-.515,foot,h-.066,z,.041,yellow);
    for(const y of [.459,1.06]){
      tube(foot+.181*s,y,z-.576,.026,.482,silver,steel,0,right);
      weights(k,foot+.102*s,y,z-.576,s,y<1.);
    }
    tube(x+.308*s,h,z,.029,.264,black,paint,0,right);
    for(const q of both)tube(x+(.308+.127*q)*s,h,z,.03,.024,yellow,paint,0,right);
  }
  tube(x,h,z,.021,1.747,chrome,steel,0,right);
  box(x,h+.052,z-.578,1.717,.064,.092,carbon);
  for(const side of both)box(x+side*.823,h+.028,z-.578,.107,.071,.106,carbon);
  box(x,.046,z-.577,1.694,.078,.139,carbon);
  k.obstacle(x,z-.577,1.6,.139);
  box(x-.823,h-.397,z+.064,.338,.113,.028,yellow);
  k.sign(x-.823,h-.397,z+.081,0,.326,'PULL UP',yellow,black,.102);
}

function machine(k,x,z,fly,tall){
  const {box,tube,line,oval}=k;
  const h=tall?2.224:2.059;
  const b=z-.814;
  k.obstacle(x,z,1.336,2.117,0,true,h,h*.5);
  for(const side of both){
    const a=x+side*.572;
    box(a,.084,z,.092,.088,1.871,silver,steel);
    for(const j of both)box(a,.057,z+j*.877,.152,.101,.159,black);
    line(a,.122,z-.722,a,h-.13,b+.378,.058,silver);
    tube(a,h-.074,b+.358,.081,.162,shade,paint,0,right);
    line(a,h-.136,b+.361,a,h-.033,b+.571,.057,silver);
    if(fly){
      const u=x+side*.632;
      line(a,h-.03,b+.57,u,h-.079,z+.32,.051,silver);
      line(u,h-.079,z+.32,u,1.218,z+.57,.044,chrome);
      tube(u,1.298,z+.563,.091,.435,black,paint,0,0,-.246);
      line(u,1.204,z+.58,u-.126*side,1.072,z+.62,.034,yellow);
      tube(u-.147*side,1.128,z+.653,.028,.358,carbon,paint);
    }else{
      line(a,h-.03,b+.569,a,h-.059,z+.707,.054,silver);
      line(a,h-.06,z+.673,x+.351*side,h-.489,z+.667,.036,silver);
      line(x+.348*side,h-.49,z+.663,x+.186*side,h-.49,z+.663,.036,carbon,paint);
      tube(x+.191*side,h-.49,z+.664,.037,.023,yellow,paint,0,right);
    }
    for(const t of [.34,.672]){
      line(x,.818,z+.053,x,.23,z+t,.043,shade);
      tube(x+side*.612,.664,z-.681,.053,.031,chrome,steel,0,right);
    }
    line(x+side*.349,.2,b-.136,x+side*.349,h-.167,b-.136,.026,shade);
    tube(x+side*.118,1.015,b+.058,.011,1.576,chrome,steel);
  }
  box(x,.106,z+.171,1.269,.092,.103,chrome,steel);
  box(x,h*.493,b-.106,.733,h-.083,.251,shade,steel);
  for(const s of both){
    box(x+.36*s,h*.481,b+.062,.059,h-.155,.22,yellow);
    box(x+.36*s,h*.481,b+.161,.029,h-.155,.034,ink);
    tube(x+s*.351,h-.091,b+.084,.035,.04,black,paint,0,0,right);
  }
  box(x,h-.036,b+.014,.741,.099,.357,carbon);
  for(let j=0;j<13;j++){
    box(x,.245+j*.056,b+.087,.476,.052,.192,carbon);
    tube(x,.245+j*.056,b+.184,.013,.009,black,paint,0,0,right);
  }
  tube(x,.469,b+.219,.024,.109,yellow,paint,0,0,right);
  line(x,.947,b+.094,x,h-.137,b+.094,.009,black);
  line(x,h-.149,b+.094,x,h-.149,z+.244,.009,black);
  for(const pitch of [b+.101,z+.252]){
    tube(x,h-.138,pitch,.075,.084,black,paint,0,right);
    tube(x,h-.138,pitch,.039,.088,yellow,paint,0,right);
  }
  box(x,.357,z+.217,.104,.519,.096,silver,steel);
  box(x,.402,z+.251,.181,.158,.141,yellow);
  box(x,.574,z+.241,.485,.116,.527,black,paint);
  oval(x,.625,z+.257,.453,.046,.484,carbon,paint);
  line(x,.336,z+.058,x,1.376,z-.149,.064,shade);
  box(x,1.065,z-.014,.436,.805,.127,black,paint,false,0,0,-.167);
  box(x,1.066,z+.056,.407,.761,.011,carbon,paint,false,0,0,-.167);
  box(x,1.535,z-.127,.316,.225,.14,black,paint,false,0,0,-.167);
  const label=fly?'CHEST FLY':'SHOULDER PRESS';
  k.sign(x,h-.277,b+.203,0,.521,label,ink,white,.074);
}

function dumbbell(k,x,y,z,r,big){
  const {form,tube}=k;
  const length=big?.285:.232;
  tube(x,y,z,.016,length+.122,chrome,steel,0,right);
  for(const s of both){
    const at=x+s*length*.5;
    form('hex',at,y,z,2*r,.103,2*r,carbon,paint,false,0,right);
    form('hex',at+s*.052,y,z,1.722*r,.006,1.722*r,'#1c1f21',paint,false,0,right);
    tube(at+s*.055,y,z,.026,.007,big?yellow:silver,steel,0,right);
    for(let i=0;i<3;i++)tube(x+s*(.024+i*.019),y,z,.018,.006,shade,steel,0,right);
  }
}

function freeWeights(k,x,z){
  const {box}=k;
  for(const s of [-1,0,1]){
    const u=x+s*1.955;
    box(u,.043,z,.153,.085,.883,carbon);
    box(u,.583,z,.094,1.134,.116,silver,steel,false,0,0,-.372);
  }
  for(let j=0;j<3;j++){
    const zz=z+.286-j*.248,y=.188+j*.411;
    for(const s of both){
      box(x,y,zz+s*.072,4.199,.057,.05,black);
      box(x,y+.036,zz+s*.083,4.181,.019,.044,shade);
    }
    for(let i=-4;i<=4;i++)dumbbell(k,x+i*.441,y+.101-j*.009,zz,.112-.016*j-.003*i,j===0);
  }
  k.obstacle(x,z,4.242,1.067,0,true,1.15,.575);
}
function benchPress(k,x,z){
  const {box,tube,line}=k;
  box(x,.451,z+.638,.426,.106,1.551,carbon);
  box(x,.5,z+.661,.386,.028,1.529,black);
  box(x,.394,z+.627,.096,.126,1.619,silver,steel);
  for(const d of both){
    box(x,.225,z+.625+d*.549,.089,.416,.097,silver,steel);
    box(x,.071,z+.628+d*.549,.76,.106,.094,silver,steel);
    box(x+.654*d,.611,z,.11,1.222,.106,silver,steel);
    box(x+.654*d,.113,z,.169,.151,.687,black);
    line(x,.114,z+.074,x+.65*d,.426,z,.054,silver);
    box(x+.654*d,1.014,z+.068,.132,.101,.126,yellow);
    weights(k,x+.74*d,1.104,z+.128,d,false);
    tube(x+.303*d,1.104,z+.128,.022,.224,shade,steel,0,right);
  }
  tube(x,1.104,z+.128,.019,2.024,chrome,steel,0,right);
  k.obstacle(x,z,2.075,.617,0,true,1.296,.649);
  k.obstacle(x,z+.622,.644,1.733,0,true,.54,.27);
  k.seat(x,.516,z+1.218,pi,'Rest on the bench');
}

function bike(k,x,z){
  const {line,tube,box,oval}=k;
  k.obstacle(x,z,.737,1.548,0,true,1.432,.716);
  for(const s of both){
    tube(x,.084,z+s*.582,.046,.719,carbon,paint,0,right);
    for(const d of both)tube(x+d*.351,.084,z+s*.582,.062,.073,black,paint,0,right);
    line(x,.318,z+.165,x,.082,z+s*.591,.063,silver);
    line(x,.314,z+.146,x+.129*s,.326,z+.131,.026,chrome);
    line(x+.129*s,.326,z+.131,x+.129*s,.324+s*.17,z+.131,.016,shade);
    box(x+.187*s,.324+s*.17,z+.131,.109,.028,.116,black);
  }
  tube(x,.354,z-.34,.287,.131,shade,steel,0,right);
  tube(x,.354,z-.34,.206,.149,black,paint,0,right);
  tube(x,.354,z-.34,.095,.151,yellow,paint,0,right);
  line(x,.326,z+.191,x,.943,z+.408,.036,chrome);
  line(x,.29,z+.139,x,1.043,z-.34,.063,carbon,paint);
  line(x,1.037,z-.34,x,1.237,z-.374,.034,silver);
  for(const s of both){
    line(x,1.237,z-.365,x+s*.239,1.14,z-.285,.023,black,paint);
    line(x+s*.239,1.14,z-.285,x+s*.256,1.334,z-.469,.026,black,paint);
  }
  oval(x,.977,z+.371,.263,.116,.36,black,paint);
  box(x,1.321,z-.456,.222,.133,.062,shade,paint,false,0,0,-.363);
  box(x,1.328,z-.419,.159,.078,.013,ink,glass,false,0,0,-.363);
}
function treadmill(k,x,z){
  const {box,tube,line}=k;
  const belt=.219;
  k.obstacle(x,z,1.001,2.225,0,true,belt,belt*.5);
  k.obstacle(x,z-.874,1.031,.568,0,true,1.18,.59);
  box(x,.126,z,.925,.133,2.126,black);
  box(x,belt-.028,z+.11,.692,.056,1.869,'#303336',fabric);
  box(x,.209,z-.866,.936,.211,.414,carbon,paint,false,0,0,-.135);
  box(x,1.299,z-.712,.821,.357,.146,carbon,paint,false,0,0,-.48);
  box(x,1.311,z-.631,.516,.237,.035,'#10272d',glass,false,0,0,-.48);
  // Speed and distance are carried by this one existing panel instance.
  // No canvas upload on each stride.
  const digits=k.form('panel',x,1.327,z-.604,.497,.128,1,'#082630',22,false,0,0,-.48,0);
  k.sign(x,1.235,z-.555,0,.403,'KM/H           METRES','#101b20','#aabcc2',.055);
  let displayed=0;
  box(x,1.151,z-.508,.163,.057,.087,red);
  for(const s of both){
    line(x+s*.429,.116,z-.941,x+s*.439,1.226,z-.692,.057,silver);
    line(x+s*.435,1.196,z-.672,x+s*.437,1.111,z+.129,.039,black,paint);
    line(x+s*.436,1.157,z-.199,x+s*.437,1.123,z+.008,.04,shade,steel);
    box(x+s*.413,.205,z+.042,.108,.076,1.998,shade);
    box(x+s*.37,.246,z+.063,.011,.003,1.936,yellow);
    box(x+s*.416,.129,z+.989,.094,.136,.101,carbon);
    k.obstacle(x+s*.437,z-.276,.086,.791,0,true,1.154,.577);
    for(const i of [0,1,2,3]){
      tube(x+s*.313,1.207+i*.057,z-.574-i*.027,.024,.036,i===0?(s===1?red:'#659363'):shade,paint,0,0,right-.48);
    }
  }
  // White belt marking passes the roller with every stride.
  const beltMark=box(x,belt+.003,z+.126,.631,.005,.026,'#676f72',paint);
  const base=beltMark.matrix.elements[14];
  const site={x,z:z+.186,kind:'jog',height:belt,yaw:0,active:false,phase:0,advance(t,m){
    site.phase=t;
    const next=m?1000*Math.min(999,Math.floor(m.distance))+Math.round(m.pace*10):0;
    if(next!==displayed&&digits.mesh){
      displayed=next;
      const attr=digits.mesh.geometry.attributes.surface;
      attr.setW(digits.ix,next);
      attr.addUpdateRange(4*digits.ix+3,1);
      attr.needsUpdate=true;
    }
    if(!beltMark.mesh)return;
    beltMark.matrix.elements[14]=base-.882+((t*1.681)%1)*1.764;
    beltMark.mesh.setMatrixAt(beltMark.ix,beltMark.matrix);
    beltMark.mesh.instanceMatrix.needsUpdate=true;
  }};
  k.treadmills??=[];
  k.treadmills.push(site);
  if(k.context.key==='A10-gym:0'){
    k.action(x,z+1.006,'Treadmill · 60 seconds',()=>k.context.activities.start('treadmill',{
      space:k.context.key,station:site,free:k.context.free,options:k.treadmills
    }),1.642,'Timer');
  }
}
