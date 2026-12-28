// Varsity block numerals are constructed from the outline in the shirt's
// own drawing coordinates. They stay sharp and follow every cloth fold.
export const gear=/* glsl */ `
float blockNumber(vec2 p,int digit,float aa){
  if(digit==7){
    float upper=max(abs(p.x)-.315,abs(p.y-.421)-.086);
    float slash=max(abs(p.x-.434*p.y-.026)-.093,max(-p.y-.506,p.y-.446));
    return edgeInk(min(upper,slash),aa);
  }
  if(digit==1){
    float upright=max(abs(p.x-.034)-.096,abs(p.y)-.498);
    float hook=max(abs(p.x+.094)-.123,abs(p.y-.428-p.x*.433)-.085);
    float base=max(abs(p.x)-.213,abs(p.y+.421)-.077);
    return edgeInk(min(upright,min(hook,base)),aa);
  }
  int segments=digit==0?63:digit==2?91:digit==3?79:digit==4?102:digit==5?109:digit==6?125:digit==8?127:111;
  int vertical=(p.x<0.?p.y<0.?16:32:p.y<0.?4:2);
  int horizontal=abs(p.y)<.24?64:p.y<0.?8:1;
  float a=max(abs(abs(p.x)-.218)-.089,abs(abs(p.y)-.207)-.224);
  float b=max(abs(p.x)-.257,(abs(p.y)<.24?abs(p.y):abs(abs(p.y)-.417))-.083);
  float corners=abs(p.x)+abs(p.y)-.718;
  float d=min((segments&vertical)!=0?a:1.,(segments&horizontal)!=0?b:1.);
  return edgeInk(max(d,corners),aa);
}
float jerseyNumber(vec2 p,int n,float aa){
  if(n<=0||n>99)return 0.;
  if(n<10)return blockNumber(p,n,aa);
  return max(blockNumber(p+vec2(.371,0.),n/10,aa),blockNumber(p-vec2(.371,0.),n%10,aa));
}
vec3 playingKit(vec3 p,vec3 base,vec3 skin,vec3 tint,vec3 clothLight,float aa,int kit){
  int k=vPart,number=int(vTone.w)&127;
  float x=abs(p.x),y=p.y,z=p.z;
  vec3 cream=vec3(1.,.987,.905),navy=vec3(.086,.12,.228),dark=base*vec3(.52,.6,.68);
  vec3 paper=mix(cream,navy,smoothstep(.531,.73,dot(base,vec3(.28,.65,.07))));
  vec3 trim=mix(cream,base,.08),ink=navy;
  int boot=(kit>>2)&7;
  vec3 pop=boot==0?cream:boot==1?navy:boot==2?vec3(1.,.198,.139):boot==3?
    vec3(.118,.889,.638):boot==4?vec3(1.,.741,.071):vec3(.647,.249,.89);
  if(k==0){
    float collar=y-1527.-.004*x*x;
    float stripe=abs(y-1442.+.48*x);
    vec3 c=mix(base,base*.81,edgeInk(stripe-36.,aa));
    c=mix(c,trim,edgeInk(stripe-5.,aa));
    c=mix(c,navy,smoothstep(137.,167.,x)*.54);
    c=mix(c,ink,edgeInk(abs(collar+9.)-7.,aa));
    if(z>21.){
      float shape=max(max(abs(p.x-81.)-24.,y-1434.),1373.-y+.63*abs(p.x-81.));
      c=mix(c,cream,edgeInk(shape,aa));
      c=mix(c,dark,edgeInk(shape+4.,aa));
      c=mix(c,cream,edgeInk(abs(y-1404.-.5*(p.x-81.))-4.,aa)*edgeInk(shape+8.,aa));
      float glyph=jerseyNumber(vec2(p.x,y-1294.)/132.,number,aa/132.);
      c=mix(c,paper,glyph);
    }else if(z< -39.){
      float glyph=jerseyNumber(vec2(-p.x,y-1285.)/194.,number,aa/194.);
      c=mix(c,paper,glyph);
    }
    return c*clothLight;
  }
  if(k==37){
    float h=vPen.z;
    vec3 c=mix(base,dark,smoothstep(345.,348.,h));
    c=mix(c,trim,edgeInk(abs(h-358.)-5.,aa));
    if((kit&32)!=0&&p.x>0.)c=mix(c,vec3(1.,.776,.117),edgeInk(abs(h-305.)-34.,aa));
    return c*clothLight;
  }
  if(k==36){
    float side=smoothstep(137.,186.,x);
    float seam=abs(z+18.);
    vec3 c=mix(navy,base,.19);
    if((kit&3)!=3){
      if(y<584.){
        if(y>402.)return (kit&3)==1?skin*tint:navy*clothLight;
        c=mix(base,cream,edgeInk(min(abs(y-375.),abs(y-345.))-8.,aa));
        c=mix(c,dark,edgeInk(abs(y-395.)-6.,aa));
      }else{
        c=mix(c,base,side*edgeInk(seam-28.,aa));
        float trimAt=y-604.-.111*x;
        c=mix(c,cream,edgeInk(abs(trimAt)-5.,aa));
        if(z>32.&&p.x<0.)c=mix(c,cream,jerseyNumber(vec2(p.x+129.,y-698.)/61.,number,aa/61.));
      }
    }else c=mix(c,base,side*edgeInk(seam-21.,aa));
    return c*clothLight;
  }
  if(k==1)return mix(cream,navy,edgeInk(abs(x-736.)-22.,aa))*clothLight;
  return (k==58?pop:k==44?cream:k==59?ink:mix(navy,pop,smoothstep(24.,31.,y)))*clothLight;
}
vec3 otherInk(vec3 p,vec3 base,vec3 clothLight,float aa){
  int k=vPart;
  vec3 navy=vec3(.088,.123,.204),canvas=vec3(.323,.524,.732),trim=vec3(.915,.851,.699);
  vec3 c=navy;
  if(k==6||k==7)c=k==6?canvas:canvas*.769;
  if(k==9)c=vec3(.591,.647,.728);
  if(k==10)c=vec3(1.,.662,.124);
  if(k==11||k==48)c=vec3(.996,.286,.493);
  if(k==12){
    c=mix(trim,navy,edgeInk(abs(abs(p.x)-22.)-5.,aa));
  }
  if(k==14||k==71)c=mix(base,navy,k==14?.19:.45);
  if(k==24){
    float a=atan(p.x+99.,p.z-38.)*1.27324;
    c=mix(base,trim,.707*step(.5,fract(a*.5)));
    c=mix(c,navy,.67*edgeInk(min(fract(a),1.-fract(a))-.012,.014));
  }
  if(k==25)c=vec3(.259,.29,.367);
  if(k==32){
    float band=mod(p.y-.41*abs(p.x)-.056*p.x,29.);
    c=mix(vec3(.173,.25,.443),navy,.69*edgeInk(abs(band-9.)-3.1,aa));
  }
  if(k==52)c=base;
  if(k==54)c=mix(vec3(.096,.341,.601),vec3(.689,.944,.965),smoothstep(.16,.27,vNormal.y));
  if(k==55){
    if(vFace.z== -4.)return vec3(.818,.499,.18)*clothLight;
    vec3 q=normalize(p);
    if(vFace.z< -2.){
      vec3 a=abs(q);
      float panel=max(dot(a,vec3(.526,.851,0.)),max(dot(a,vec3(.851,0.,.526)),dot(a,vec3(0.,.526,.851))));
      c=mix(vec3(1.,.948,.82),navy,smoothstep(.879,.904,panel));
    }else{
      float groove=min(abs(q.y),abs(q.z));
      groove=min(groove,abs(abs(q.x)-.642+.28*q.y*q.y));
      c=mix(navy,vec3(.97,.349,.127),smoothstep(.014,.041,groove));
    }
  }
  return c*clothLight;
}
`;
