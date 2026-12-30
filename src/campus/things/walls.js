// Walls and fences, each along a line of [x, z] points in the campus's metres: a plain boundary wall (with razor
// wire, where it faces the public road), a railing on a dwarf wall, Harihar Bhawan's cement wall under its spear
// railing, a hostel's bar gate between piers, and the administrative building's own front wall of pink plaster
// piers, arched panels and black railings.
import { COLOUR } from '../world.js';
import { FINISH, maker } from './paint.js';

const BLACK = [0.07, 0.07, 0.075];

/** Each straight stretch of a line: where it starts, its length, and the turn that lays +x along it. */
function stretches(line) {
  const out = [];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1];
    const [bx, bz] = line[i];
    const length = Math.hypot(bx - ax, bz - az);
    if (length > 0.05) out.push({ ax, az, bx, bz, length, by: Math.atan2(-(bz - az), bx - ax) });
  }
  return out;
}
const solid = (m, s, high, thick) => m.solids.push({ box: [(s.ax + s.bx) / 2, (s.az + s.bz) / 2, s.length, thick, high, s.by] });

/**
 * A coping runs along the wall. Optional bay spacing adds shallow concrete piers.
 * Both those details fit inside the same continuous collision box as the wall.
 */
export function wall(field, entry) {
  const m = maker(field);
  const { height = 2.2, thick = 0.25 } = entry;
  for (const s of stretches(entry.line)) {
    m.at(s.ax, s.az, s.by, () => {
      m.colour = COLOUR[entry.paint] ?? entry.colour ?? [0.78, 0.74, 0.66];
      m.finish = FINISH[entry.finish ?? 'plain'];
      m.param = entry.finish === 'cement' ? .47 : 0;
      m.box(0, 0, -thick / 2, s.length, height, thick / 2, 'bt');
      if (entry.bay > 0) {
        const base = m.colour, half = thick * .5;
        const count = Math.max(1, Math.round(s.length / entry.bay));
        // Runoff below the coping and a deeper toe along the worn side.
        m.colour = base.map(c => c * .62);
        m.box(0, 0, -half-.021, s.length, .18, half+.021);
        m.colour = base.map(c => c * .71);
        m.box(0, height-.055, -half-.016, s.length, height, half+.016, 'bt');
        for (let i = 0; i < count; ++i) {
          const x = s.length * i / count;
          const shade = .765 + .064 * Math.sin(2.71 * i + s.ax);
          m.colour = base.map(c => c * shade);
          m.box(x-.112, 0, -half-.059, x+.112, height, half+.059, 'bt');
        }
        m.colour = base;
      }
      m.colour = m.colour.map((c) => c * 0.8);
      m.finish = FINISH.plain;
      m.param = 0;
      const lip = entry.bay ? .085 : .04;
      m.box(0, height, -thick / 2 - lip, s.length, height + 0.08, thick / 2 + lip, '');
      if (entry.wire) {
        // (a coil seen from the side is a row of crossed loops: two leaning sheets of open work)
        m.colour = [0.5, 0.51, 0.52];
        m.finish = FINISH.lattice;
        m.param = 0.45;
        for (const lean of [-0.16, 0.16]) m.quad([0, height + 0.08, -lean], [s.length, height + 0.08, -lean], [s.length, height + 0.53, lean], [0, height + 0.53, lean]);
      }
    });
    solid(m, s, height, thick + 0.3);
  }
  return m.build();
}

/**
 * A railing of black bars on a low wall, a post every few metres. The wall is brick unless it says `paint` (a colour
 * of the palette, on plaster); with `flowers`, hibiscus grows along its far side and through the bars.
 */
export function fence(field, entry) {
  const m = maker(field);
  const { base = 0.55, height = 1.6 } = entry;
  for (const s of stretches(entry.line)) {
    m.at(s.ax, s.az, s.by, () => {
      if (entry.flowers) {
        m.colour = [0.07, 0.19, 0.06];
        m.finish = FINISH.leaf;
        m.param = 0.3;
        m.box(0.3, 0, -0.95, s.length - 0.3, height + 0.15, -0.2);
      }
      m.colour = COLOUR[entry.paint] ?? entry.colour ?? [0.56, 0.2, 0.15];
      m.finish = entry.paint ? FINISH.plain : FINISH.brick;
      m.box(0, 0, -0.12, s.length, base, 0.12);
      m.colour = BLACK;
      m.finish = FINISH.rails;
      m.param = height - base;
      m.quad([0, base, 0], [s.length, base, 0], [s.length, height, 0], [0, height, 0]);
      m.finish = FINISH.metal;
      m.param = 0.2;
      for (let x = 0; x <= s.length; x += s.length / Math.max(1, Math.round(s.length / 2.5))) m.box(x - 0.03, base, -0.03, x + 0.03, height + 0.06, 0.03);
    });
    solid(m, s, height, 0.5);
  }
  return m.build();
}

// The south facade of Golden Jubilee has short peach panels with a
// round-topped recess in each pier. The fence does not disappear behind
// the arched panels. The upper black spikes read against the lawn from
// the road and are short independent solids in the close view.
export function railwall(field,entry) {
  const m=maker(field);
  const pink=entry.colour??[.74,.412,.281], shade=t=>pink.map(c=>c*t);
  const use=(c,f=FINISH.plaster,p=.527)=>{m.colour=c;m.finish=f;m.param=p};
  const trim=shade(1.154), iron=[.033,.029,.028];
  function lantern(x){
    use(iron,FINISH.metal,.327);
    m.post(x,0,.102,.051,2.438,2.566,8);
    m.post(x,0,.053,.128,2.566,2.627,6);
    use([1,.781,.49],FINISH.lamp,1.78);
    m.post(x,0,.104,.143,2.627,2.862,6);
    use(iron,FINISH.metal,.329);
    for(let j=0;j<6;j++){
      const a=Math.PI*j/3, c=Math.cos(a),s=Math.sin(a);
      m.tube([x+c*.106,2.623,s*.106],[x+c*.145,2.874,s*.145],.011,4);
    }
    m.post(x,0,.173,.169,2.859,2.898,6);
    m.post(x,0,.172,.017,2.891,3.018,6);
    m.post(x,0,.021,.013,3.018,3.079,6);
    m.light([x,2.746,.381],{colour:[1,.72,.441],reach:6,power:.361,top:3,head:1});
  }
  function pier(x,lit) {
    use(pink);
    m.box(x-.315,0,-.318,x+.315,2.324,.237);
    for(const side of [-1,1]){
      const u=x+side*.263;
      m.box(u-.053,.019,.215,u+.053,2.304,.348,'');
    }
    m.box(x-.241,.034,.21,x+.241,.414,.345,'');
    m.box(x-.218,1.966,.217,x+.218,2.303,.348,'');
    use(shade(.733));
    m.quad([x-.211,.41,.241],[x+.211,.41,.241],[x+.211,1.965,.241],[x-.211,1.965,.241]);
    const arc=(i,z)=>[x-.211*Math.cos(Math.PI*i/9),1.762+.208*Math.sin(Math.PI*i/9),z];
    for(let i=0;i<9;i++){
      const a=arc(i,.35),b=arc(i+1,.35);
      use(pink);
      m.quad(a,b,[b[0],1.967,.35],[a[0],1.967,.35]);
      use(shade(.803));
      m.quad(a,arc(i,.241),arc(i+1,.241),b);
    }
    use(shade(.872),FINISH.tread);
    m.box(x-.357,.017,-.339,x+.357,.145,.389);
    m.box(x-.334,2.299,-.347,x+.334,2.362,.386,'');
    use(trim,FINISH.tread);
    m.box(x-.385,2.361,-.383,x+.385,2.442,.423,'');
    if(lit)lantern(x);
  }
  function bay(a,b,arched){
    const base=arched?1.077:.47,top=1.984;
    use(pink);
    m.box(a,0,-.146,b,base,.146);
    use(shade(.894),FINISH.tread);
    m.box(a,.025,-.162,b,.134,.167);
    use(trim,FINISH.tread);
    m.box(a,base-.071,-.154,b,base+.016,.167,'');
    const profile=j=>base+.671*Math.sin(Math.PI*j);
    if(arched){
      const p=(j,z)=>[a+(b-a)*j/14,profile(j/14)+.016,z];
      for(let j=0;j<14;j++){
        use(pink);
        for(const z of [-.143,.143]){
          const u=p(j,z),v=p(j+1,z);
          m.quad([u[0],base-.003,z],[v[0],base-.003,z],v,u);
        }
        m.quad(p(j,-.15),p(j+1,-.15),p(j+1,.15),p(j,.15));
        use(shade(.845),FINISH.tread);
        m.tube(p(j,.138),p(j+1,.138),.047,5);
      }
      // Round boss and paired shoulders pressed into the arch.
      use(shade(.85),FINISH.cement);
      const cx=(a+b)*.5;
      m.tube([cx,1.128,.145],[cx,1.128,.195],.294,15);
      use(trim);
      m.tube([cx,1.128,.181],[cx,1.128,.211],.258,15);
      for(const s of [-1,1]){
        m.tube([cx+s*.28,1.129,.168],[cx+s*.478,.959,.168],.027,5);
        m.tube([cx+s*.478,.959,.168],[cx+s*(b-a)*.431,.959,.168],.027,5);
      }
    }
    use(iron,FINISH.metal,.242);
    for(const y of [1.829,1.971])m.box(a,y,-.079,b,y+.036,-.038,'');
    if(!arched)m.box(a,.641,-.089,b,.676,-.034,'');
    const n=Math.max(2,Math.round((b-a)/.127));
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,u=a+t*(b-a),lo=arched?profile(t):base;
      m.post(u,-.057,.013,.013,lo,top+.052,4,false);
      m.post(u,-.057,.025,.002,top+.051,top+.156+(i%2)*.019,4,false);
    }
  }
  for(const s of stretches(entry.line)){
    const count=entry.count??Math.max(1,Math.round(s.length/4.604)),w=s.length/count;
    m.at(s.ax,s.az,s.by,()=>{
      for(let i=0;i<=count;i++){
        pier(i*w,i%2===0);
        if(i<count)bay(i*w+.307,(i+1)*w-.307,i%2===0);
      }
    });
    solid(m,s,2.121,.64);
  }
  return m.build();
}

/**
 * Harihar Bhawan's wall by its road: bare cement plaster chest high, black where the rain runs down it, and on it a
 * maroon-brown railing of square bars with a line of square panels under its top rail and spear tips over it.
 */
export function spearwall(field, entry) {
  const m = maker(field);
  const { base = 1.2, height = 2.15 } = entry;
  for (const s of stretches(entry.line)) {
    m.at(s.ax, s.az, s.by, () => {
      m.colour = COLOUR.wall_cement;
      m.finish = FINISH.cement;
      m.param = 1;
      m.box(0, 0, -0.12, s.length, base, 0.12);
      m.box(0, 0, -0.2, s.length, 0.14, 0.2);
      m.colour = COLOUR.rail_maroon;
      m.finish = FINISH.rails;
      m.param = height - 0.18 - base;
      m.quad([0, base, 0], [s.length, base, 0], [s.length, height - 0.18, 0], [0, height - 0.18, 0]);
      // (the bars go on up through the top rail as spears)
      m.param = 9;
      m.quad([0, height - 0.25, 0], [s.length, height - 0.25, 0], [s.length, height, 0], [0, height, 0]);
      m.finish = FINISH.metal;
      m.param = 0.3;
      m.box(0, height - 0.36, -0.015, s.length, height - 0.32, 0.015, '');
      for (let x = 0; x <= s.length + 1e-6; x += s.length / Math.max(1, Math.round(s.length / 2.4))) m.box(x - 0.025, base, -0.025, x + 0.025, height - 0.1, 0.025);
    });
    solid(m, s, height, 0.5);
  }
  return m.build();
}

/**
 * A hostel's gate, facing +z: two square plastered piers, dirty white and streaked, a gate of black upright bars in
 * two leaves between them (one stood open), and a low wall with a black railing running `wings` metres out from each
 * pier.
 */
export function bargate(field, entry) {
  const m = maker(field);
  const { wide = 4.2, wings = 7 } = entry;
  const half = wide / 2;
  for (const side of [-1, 1]) {
    const x = side * (half + 0.25);
    m.colour = [0.74, 0.74, 0.7];
    m.finish = FINISH.cement;
    m.param = 0.8;
    m.box(x - 0.25, 0, -0.25, x + 0.25, 2.3, 0.25);
    m.box(x - 0.3, 2.3, -0.3, x + 0.3, 2.4, 0.3, '');
    m.solids.push({ box: [x, 0, 0.5, 0.5, 2.3, 0] });
    const [a, b] = [side * (half + 0.5), side * (half + 0.5 + wings)];
    m.param = 1;
    m.box(Math.min(a, b), 0, -0.1, Math.max(a, b), 0.6, 0.1);
    m.colour = [0.05, 0.05, 0.055];
    m.finish = FINISH.rails;
    m.param = 0.95;
    m.quad([Math.min(a, b), 0.6, 0], [Math.max(a, b), 0.6, 0], [Math.max(a, b), 1.55, 0], [Math.min(a, b), 1.55, 0]);
    m.solids.push({ box: [(a + b) / 2, 0, wings, 0.4, 1.55, 0] });
  }
  // the leaves: the entering one shut, the other swung in
  m.colour = [0.05, 0.05, 0.055];
  m.finish = FINISH.rails;
  m.param = 1.75;
  m.quad([-half, 0.1, 0], [0, 0.1, 0], [0, 1.85, 0], [-half, 1.85, 0]);
  m.quad([half, 0.1, 0], [half - 0.3, 0.1, -half + 0.1], [half - 0.3, 1.85, -half + 0.1], [half, 1.85, 0]);
  m.solids.push({ box: [-half / 2, 0, half, 0.2, 1.85, 0] });
  return m.build();
}
