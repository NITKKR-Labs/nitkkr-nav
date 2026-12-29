import campus from '../data/campus.json';
import {gardenPools,aeWorld} from './ae-layout.js';

// Campus signs are redrawn with local fonts and vector shapes. The shop mix
// and type sizes are reconstructions, never photos or pasted screenshots.
export function campusBoards({ line, board, crest, print, LATIN, NARROW, SERIF, HINDI }) {
  const iv = '#f7f6ef', marine = '#123761', navy = '#092547', blue = '#195990';
  const shop = (headline, sub, base, band = iv, ink = marine, symbol = '') => [480,100,(ctx,w,h)=>{
    board(ctx,w,h,base,'#e3e3dd',3);
    ctx.fillStyle=band;
    ctx.fillRect(3,66,w-6,h-69);
    let x=w/2, width=w-28;
    if (symbol==='medical') {
      ctx.fillStyle=iv;
      ctx.fillRect(27,11,16,43);
      ctx.fillRect(13,24,44,16);
      x+=24; width-=53;
    } else if (symbol==='photo') {
      ctx.fillStyle=iv;ctx.fillRect(13,19,49,33);ctx.fillRect(25,12,21,10);
      ctx.fillStyle=base;ctx.beginPath();ctx.arc(37,35,12,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=iv;ctx.beginPath();ctx.arc(37,35,6,0,Math.PI*2);ctx.fill();
      x+=27; width-=55;
    }
    line(ctx,headline,x,36,44,width,iv,NARROW);
    line(ctx,sub,w/2,82,24,w-28,ink,NARROW,'bold');
  }];
  const title = (words, colour=iv, back=null, width = 560) => [width,96,(ctx,w,h)=>{
    if(back) board(ctx,w,h,back);
    line(ctx,words,w/2,h*.555,h*.88,w*.97,colour,NARROW);
  }];
  const hostelArrow = (name,num) => [480,198,(ctx,w,h)=>{
    board(ctx,w,h,'#123c79',iv,6);
    line(ctx,name,w*.5,49,51,w*.902,iv,NARROW);
    line(ctx,'HOSTEL No. '+num,w*.5,103,39,w*.786,iv,NARROW);
    ctx.fillStyle=iv;ctx.fillRect(52,146,330,11);
    ctx.beginPath();ctx.moveTo(377,129);ctx.lineTo(428,151);ctx.lineTo(377,175);ctx.fill();
  }];
  return {
    // Clip 0001 shows a campus plan beside the greeting. Only the frame
    // can be read, so this plan is redrawn from the same map as the world.
    campusMap:[520,650,(ctx,w,h)=>{
      board(ctx,w,h,iv,'#526453',8);
      ctx.fillStyle='#215747';ctx.fillRect(7,7,w-14,76);
      line(ctx,'परिसर मानचित्र',w*.5,29,30,w*.78,iv,HINDI);
      line(ctx,'C A M P U S   M A P',w*.5,63,27,w*.82,iv,SERIF);
      crest(ctx,52,46,28,iv);
      ctx.save();
      ctx.beginPath();ctx.rect(14,91,w-28,443);ctx.clip();
      const px=x=>265+x*.322,py=z=>247+z*.322;
      function trace(points,fill,edge,thickness=1){
        ctx.beginPath();for(const [x,z] of points)ctx.lineTo(px(x),py(z));
        if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
        if(edge){ctx.strokeStyle=edge;ctx.lineWidth=thickness;ctx.stroke();}
      }
      const boundary=campus.boundaries.find(a=>a.name?.includes('Technology'));
      trace(boundary.polygon,'#d5e5c6','#779c6b',2);
      for(const a of campus.sports)if(a.polygon&&a.in_campus)trace(a.polygon,'#afcea1','#85a77a');
      for(const a of campus.water)if(a.polygon&&a.in_campus)trace(a.polygon,'#74b5d4');
      for(const r of campus.roads)trace(r.centre_line,null,'#98a092',3.4);
      for(const r of campus.roads)trace(r.centre_line,null,iv,1.99);
      for(const b of campus.buildings)if(b.in_campus&&b.label!=='A9')trace(b.footprint,'#b5815f','#805639',.53);
      for(const {x0,x1,z0,z1} of gardenPools)trace([[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(p=>aeWorld(...p)),'#8abccb','#5793ab',.37);
      ctx.restore();
      ctx.fillStyle=navy;ctx.beginPath();ctx.moveTo(462,135);ctx.lineTo(475,175);ctx.lineTo(462,166);ctx.lineTo(449,175);ctx.fill();
      line(ctx,'N',462,122,24,39,navy,LATIN);
      function mark(x,y,s,fill){
        ctx.fillStyle=fill;ctx.strokeStyle=iv;ctx.lineWidth=2;
        ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.fill();ctx.stroke();
        line(ctx,s,x,y+1,16,18,iv,LATIN);
      }
      const keys=[
        ['B11','Admin'],['B21','Library'],['B35','Market'],
        ['B1','Main building'],['A10','Sports'],['B10','Open theatre']
      ];
      for(const [i,[id,label]] of keys.entries()){
        const [u,v]=campus.buildings.find(b=>b.label===id).centroid;
        const x=38+158*(i%3),y=561+33*Math.floor(i/3);
        mark(px(u),py(v),i+1,marine);mark(x,y,i+1,marine);
        line(ctx,label,x+19,y+1,18,124,navy,NARROW,'bold','left');
      }
      const red='#ad3729';
      mark(px(549.4),py(19.6),'★',red);
      ctx.fillStyle=red;ctx.fillRect(355,272,143,29);
      line(ctx,'YOU ARE HERE',426,288,19,131,iv,NARROW);
      line(ctx,'NIT KURUKSHETRA    •    © OpenStreetMap contributors',260,626,14,454,marine,NARROW);
    }],
    // The lodge carries a sun-faded technology mural. Recompose the visible
    // graphic motifs rather than claiming a transcription of the faint text.
    lodgePainting:[936,148,(ctx,w,h)=>{
      board(ctx,w,h,'#c49c7b');
      function stroke(points,ink,weight=3){
        ctx.lineWidth=weight;ctx.strokeStyle=ink;ctx.beginPath();
        for(const [x,y] of points)ctx.lineTo(x,y);ctx.stroke();
      }
      function disk(x,y,r,ink) {
        ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=ink;ctx.fill();
      }
      const ink='#51463b',blue='#4f6475',red='#a34532';
      ctx.globalAlpha=.77;
      stroke([[21,0],[12,31],[24,47],[19,73],[43,94],[46,119],[69,147]],blue,8);
      for(let i=0;i<7;i++){
        const v=11+20*i,t=67+5*(i-3),x=133+((i*7)%4)*29;
        stroke([[76,v],[119,t],[x,t],[x+41,v],[x+59,v]],i%2?ink:blue,2);
        ctx.strokeRect(x+59,v-8,26,16);
        disk(x+72,v,3,ink);
      }
      for(let i=0;i<3;i++){
        disk(326+i*21,89+i*11,6,ink);
        stroke([[331+i*21,90+i*11],[331+i*21,53+i*11],[351+i*21,65+i*11]],ink);
        ctx.beginPath();ctx.ellipse(370,32,27,7,Math.PI*i/3,0,2*Math.PI);ctx.stroke();
      }
      for(let i=0;i<12;i++) {
        const x=414+i*27;
        ctx.fillStyle=i%3?red:'#cb6936';ctx.globalAlpha=.41+(i%3)*.108;
        ctx.beginPath();ctx.ellipse(x,73,13,42+i%3*6,-.072,0,Math.PI*2);ctx.fill();
        stroke([[x-11,43],[x+2,99],[x+12,74]],ink,2);
      }
      ctx.globalAlpha=.75;
      line(ctx,'Techno',510,83,94,212,ink,SERIF,'italic');
      for(let i=0;i<9;i++){
        const x=650+(i*73)%112,y=24+(i*51)%106;
        stroke([[x,y],[x+7,y+15],[x+17,y-4]],iv,3);
      }
      for(let i=0;i<2;i++){
        const x=783+i*31;
        disk(x,20,9,ink);ctx.fillStyle=ink;ctx.fillRect(x-9,30,18,43);
        for(const s of [-1,1])stroke([[x+3*s,57],[x+s*7,108]],ink,6);
        stroke([[x-14,11],[x+15,11]],ink,5);
      }
      for(let i=0;i<5;i++)stroke([[840+i*17,122-i*12],[857+i*17,122-i*12],[857+i*17,110-i*12]],red);
      ctx.globalAlpha=.31;
      for(let i=0;i<280;i++)disk((i*179)%w,(i*i*387)%h,1+i%5,i%3?'#dfc3a1':'#bfa18d');
    }],
    studentParking:[359,183,(ctx,w,h)=>{
      board(ctx,w,h,iv,'#433e3e',6);
      line(ctx,'PARKING',w/2,49,62,w*.91,'#211e22',NARROW);
      line(ctx,'FOR',w/2,98,35,w*.32,'#211e22',NARROW);
      line(ctx,'STUDENTS ONLY',w/2,145,44,w*.91,'#211e22',NARROW);
      ctx.fillStyle='#9c2830';
      for(const side of [-1,1]){
        const x=w/2+side*123;
        ctx.fillRect(side<0?x:x-69,91,69,11);
        ctx.beginPath();ctx.moveTo(x+side*27,96);ctx.lineTo(x,76);ctx.lineTo(x,116);ctx.fill();
      }
    }],
    pwdWay:[328,205,(ctx,w,h)=>{
      board(ctx,w,h,'#17564a','#d0dfd5',4);
      line(ctx,'HARYANA PWD B&R',w*.5,44,32,w*.899,iv,NARROW);
      line(ctx,'OFFICE & RESIDENTIAL',w*.5,102,34,w*.898,iv,NARROW);
      line(ctx,'COMPLEX',w*.418,161,31,w*.631,iv,NARROW);
      ctx.fillStyle=iv;
      ctx.fillRect(222,157,56,8);
      ctx.beginPath();ctx.moveTo(272,144);ctx.lineTo(302,161);ctx.lineTo(272,178);ctx.fill();
    }],
    // The 06:16 mechanical door and suspended board are separate signs.
    mechanicalDoor:[576,110,(ctx,w,h)=>{
      board(ctx,w,h,'#221b19','#e2b879',3);
      line(ctx,'यांत्रिक अभियांत्रिकी विभाग',w*.5,34,42,w*.954,'#dfbe91',HINDI);
      line(ctx,'DEPT. OF MECHANICAL ENGINEERING',w*.5,83,40,w*.968,'#ecc893',NARROW);
    }],
    mechanicalArrow:[514,78,(ctx,w,h)=>{
      board(ctx,w,h,'#231c1a','#e4c099',3);
      line(ctx,'DEPT. OF MECHANICAL ENGINEERING',w*.5,41,42,w*.923,'#e2b887',NARROW);
    }],
    electricalArrow:[484,76,(ctx,w,h)=>{
      board(ctx,w,h,'#241c19','#ceb487',3);
      line(ctx,'DEPT. OF ELECTRICAL ENGG.',w*.551,41,43,w*.838,'#ddbb84',NARROW);
      ctx.fillStyle='#e7c585';ctx.fillRect(24,32,30,12);
      ctx.beginPath();ctx.moveTo(34,15);ctx.lineTo(10,38);ctx.lineTo(34,61);ctx.fill();
    }],
    labNotice:[118,162,(ctx,w,h)=>{
      board(ctx,w,h,'#efeade','#404759',2);
      line(ctx,'NIT KURUKSHETRA',w*.5,15,16,w*.891,'#2d4473',NARROW);
      line(ctx,'WARNING',w*.5,33,13,w*.798,'#ae3432',NARROW);
      for(let j=0;j<11;j++){
        ctx.fillStyle=j%3?'#93897d':'#78625a';
        ctx.fillRect(12,44+8*j,86-8*Math.cos(2*j),3);
      }
      ctx.fillStyle='#304d75';ctx.fillRect(4,143,w-8,16);
    }],
    siemensName:[452,262,(ctx,w,h)=>{
      board(ctx,w,h,'#e4e0d4','#ada599',4);
      crest(ctx,w*.5,66,55);
      line(ctx,'Siemens Centre of Excellence',w*.5,148,39,w*.939,'#342f2e',LATIN);
      line(ctx,'National Institute of Technology Kurukshetra',w*.5,193,27,w*.931,'#45403e',NARROW);
    }],
    siemensGraphic:[368,216,(ctx,w,h)=>{
      board(ctx,w,h,'#6e2532','#733742',4);
      // Hexagonal icon panel seen at 00:58, redrawn with geometric marks.
      for(let i=0;i<5;i++)for(let j=0;j<3;j++){
        const x=38+73*i,y=35+69*j+((i%2)?18:0),ink=[iv,'#82b1b6','#a84b4c','#768b97'][(i+3*j)%4];
        ctx.fillStyle=ink; ctx.beginPath();
        for(let a=0;a<6;a++)ctx.lineTo(x+29*Math.cos(a*Math.PI/3),y+29*Math.sin(a*Math.PI/3));
        ctx.closePath();ctx.fill();
        ctx.strokeStyle='#433d3f';ctx.lineWidth=3;
        ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*1.531);ctx.stroke();
        ctx.fillStyle='#433d3f';ctx.fillRect(x-4,y-4,8,8);
      }
    }],
    lectureComplex:title('LECTURE HALL COMPLEX',iv,'#632d2a',647),
    lBlock:[448,91,(ctx,w,h)=>{
      board(ctx,w,h,'#191b1c','#dbbc79',3);
      line(ctx,'L   B L O C K',w*.5,49,72,w*.82,'#ead594',SERIF);
    }],
    lectureDoor:title('L-3',iv,'#191d23',212),
    ccnEntrance:[596,92,(ctx,w,h)=>{
      board(ctx,w,h,marine,iv,3);
      line(ctx,'CENTRE OF COMPUTING',w*.5,27,39,w*.89,iv,NARROW);
      line(ctx,'AND NETWORKING',w*.5,66,39,w*.85,iv,NARROW);
    }],
    eceEntrance:[657,97,(ctx,w,h)=>{
      board(ctx,w,h,'#1c2a39','#dbc99b',3);
      line(ctx,'DEPARTMENT OF ELECTRONICS',w*.5,29,39,w*.94,'#f6e8c0',NARROW);
      line(ctx,'AND COMMUNICATION ENGINEERING',w*.5,69,39,w*.94,'#f6e8c0',NARROW);
    }],
    facultyNotices:[360,180,(ctx,w,h)=>{
      board(ctx,w,h,'#185293','#bab4a6',7);
      line(ctx,'N O T I C E S',w*.5,24,19,207,iv,NARROW);
      for(let i=0;i<11;i++){
        const x=18+i%6*55,y=41+Math.floor(i/6)*64;
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(i*12.69)*.093);
        ctx.fillStyle=i%3?'#ede5d2':'#a5b6c8';ctx.fillRect(0,0,41,55);
        print(ctx,4,7,33,8,5,'#76777a');
        ctx.fillStyle=i%2?'#ca4949':'#832723';ctx.fillRect(19,1,4,4);
        ctx.restore();
      }
    }],
    // The market. The red/yellow lettering, blue bands, dry cleaner,
    // lunch ad, milk booth and pizza counter are visible in local photos.
    // The arcade fascias in the market walk at 01:33–01:48 share
    // two panels. The office signs at the parapet are separate.
    fruitStore: shop('FRESH FRUITS   /   JUICE','फल और जूस     •     NIT MARKET','#115e84'),
    sweetShop: shop('CONFECTIONERY','BAKERY      •      SWEETS      •      SNACKS','#8c3e31'),
    sbiStair:[432,115,(ctx,w,h)=>{
      board(ctx,w,h,'#0377a0','#e4e2d7',3);
      line(ctx,'भारतीय स्टेट बैंक',w*.5,43,51,w*.944,iv,HINDI);
      line(ctx,'एन. आई. टी. कुरुक्षेत्र',w*.5,91,27,w*.861,iv,HINDI);
    }],
    upperMarket:[566,132,(ctx,w,h)=>{
      board(ctx,w,h,'#115181','#f1f1e7',3);
      line(ctx,'FIRST FLOOR',w*.5,36,43,w*.892,iv,NARROW);
      line(ctx,'←     SBI       /       INDIA POST    →',w*.5,94,41,w*.909,iv,NARROW);
    }],
    stairLanding:[381,128,(ctx,w,h)=>{
      board(ctx,w,h,'#115181','#f1f1e7',3);
      line(ctx,'FIRST FLOOR',w*.5,33,46,w*.898,iv,NARROW);
      line(ctx,'SBI   /   INDIA POST',w*.5,88,39,w*.907,iv,NARROW);
    }],
    pizzaStrip:[89,409,(ctx,w,h)=>{
      board(ctx,w,h,'#02638e',iv,2);
      ctx.fillStyle='#bb242c';ctx.fillRect(1,2,w-2,157);ctx.fillRect(1,341,w-2,66);
      for(const [i,t] of ['LUNCH','FEAST','DINE','IN','PIZZA','COMBO','DRINKS','NIT','MARKET'].entries()){
        line(ctx,t,w*.5,30+i*44,i<2?26:22,w*.914,iv,NARROW);
      }
    }],
    provision: shop('PROVISION STORE','Groceries   •   Snacks   •   Cold Drinks',blue),
    medical: shop('PROVISION   /   MEDICAL STORE','KIRTI MEDICOSE','#10557c','#15789b',iv,'medical'),
    photo: shop('PHOTO STUDIO   /   PHOTOSTAT   /   LAMINATION','NEW CHOICE PHOTO STUDIO','#145378','#12749d',iv,'photo'),
    printShop: shop('STATIONERY   /   COMPUTER','VISION SALES','#154966','#167ca2',iv),
    tailor: shop('DRY CLEANERS','M/s. R.K. DRYCLEANERS','#145577','#067fa8',iv),
    grocery: shop('GENERAL STORE','डेयरी    •    बेकरी    •    नमकीन','#2d629d'),
    salon: shop('HAIR SALON','M E N   /   G R O O M I N G','#212426','#c4a678','#25211e'),
    tea: shop('TEA & SNACKS','चाय    •    नाश्ता    •    कॉफी','#a04b21','#e6c27b','#562014'),
    juice:[690,134,(ctx,w,h)=>{
      board(ctx,w,h,'#5a2c2c','#8e5f27',4);
      line(ctx,'M/S JAGDEEP FRUITS & JUICE CORNER',w*.5,35,53,w*.931,'#ffdc6a',NARROW);
      line(ctx,'ताज़े फल और जूस',w*.5,79,33,w*.73,iv,HINDI);
      line(ctx,'NEAR JUBILEE HALL & LIBRARY   •   NIT KURUKSHETRA',w*.5,112,26,w*.951,'#ffd997',NARROW);
    }],
    // White two-line plaque surrounded by red soft-drink panels.
    // Generic food pictogram. Current operator and menu unverified.
    sharmaFoodSpot:title('Sharma Food Spot','#36332d','#f4f0df',556),
    foodPoint:[620,103,(ctx,w,h)=>{
      board(ctx,w,h,'#ecdfc5','#1e4752',5);
      for(const side of [-1,1]){
        for(let i=0;i<2;i++){
          ctx.fillStyle=i?'#a76543':'#446e6d';
          ctx.fillRect(w*.5+side*(i?81:69),i?46:54,side*(i?155:182),4);
        }
      }
      ctx.fillStyle='#174749';
      ctx.beginPath();ctx.arc(310,46,37,0,Math.PI);ctx.fill();
      ctx.fillRect(281,82,58,4);
      ctx.strokeStyle='#a65735';ctx.lineWidth=4;
      for(const x of [294,310,326]){
        ctx.beginPath();ctx.moveTo(x,40);ctx.bezierCurveTo(x-8,31,x+9,25,x,15);ctx.stroke();
      }
    }],
    oatWorks:[546,242,(ctx,w,h)=>{
      board(ctx,w,h,'#f6f2df','#262823',6);
      ctx.fillStyle='#e9b433';ctx.fillRect(6,6,w-12,62);
      line(ctx,'OPEN AIR THEATRE',w/2,39,47,w*.888,'#222822',NARROW);
      line(ctx,'निर्माण कार्य जारी है',w/2,111,53,w*.81,'#292822',HINDI);
      line(ctx,'UNDER CONSTRUCTION',w/2,167,39,w*.892,'#272923',NARROW);
      ctx.fillStyle='#a92f24';ctx.fillRect(6,196,w-12,40);
      line(ctx,'NO ENTRY',w/2,215,34,w*.59,iv,NARROW);
    }],
    counterPalms:[530,172,(ctx,w,h)=>{
      board(ctx,w,h,'#1c4175');
      for(const x of [56,142,231,326,417,485]){
        ctx.save();ctx.translate(x,h*.83);ctx.rotate(.21*Math.sin(x));
        ctx.strokeStyle='#6da9b0';ctx.lineWidth=4;
        const H=55+18*Math.sin(x*1.3);
        ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-7,-H*.43,3,-H);ctx.stroke();
        for(let i=0;i<8;i++){
          const a=i*.77,dx=Math.cos(a)*37,dy=Math.sin(a)*24;
          ctx.fillStyle=i%2?'#4c9399':'#72b9ba';
          ctx.beginPath();ctx.moveTo(3,-H);
          ctx.quadraticCurveTo(3+dx*.7,-H+dy*.48-17,3+dx,-H+dy);
          ctx.quadraticCurveTo(3+dx*.5,-H+dy*.41-3,3,-H);ctx.fill();
        }
        ctx.restore();
      }
    }],
    benchNotice:[281,153,(ctx,w,h)=>{
      board(ctx,w,h,'#f2e9d2','#629892',7);
      ctx.fillStyle='#49887f';ctx.fillRect(13,13,255,23);
      ctx.fillStyle='#ad4740';ctx.fillRect(21,48,92,44);
      print(ctx,128,53,112,5,9,'#47726e');
      ctx.fillStyle='#41637b';ctx.fillRect(14,112,253,29);
    }],
    // A new mural of a student reading beneath the flowering canopy.
    muralLeaves:[400,326,(ctx,w,h)=>{
      board(ctx,w,h,'#378f93');
      function oval(x,y,rx,ry,col,theta=0){
        ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(x,y,rx,ry,theta,0,Math.PI*2);ctx.fill();
      }
      oval(318,19,89,77,'#efcf82');
      for(let i=0;i<37;i++)oval(i*23%430,i*33%350,63,16,['#b7d396','#67b78c','#19666d','#2083a7'][i%4],i*1.35);
      oval(191,117,54,77,'#253b49',-.23);
      oval(213,109,42,47,'#db9d68',-.17);
      oval(175,89,51,37,'#213540',-.8);
      oval(236,107,5,4,'#30303b');
      oval(201,235,84,99,'#ee844b',.43);
      oval(232,229,29,87,'#cb5449',-.84);
      oval(277,246,46,14,'#f5b475',-.07);
      ctx.fillStyle='#efe3cd';ctx.beginPath();ctx.moveTo(241,232);ctx.lineTo(213,177);ctx.lineTo(280,194);ctx.lineTo(330,156);ctx.lineTo(312,217);ctx.lineTo(281,245);ctx.fill();
      for(let i=0;i<18;i++)oval(i*27,306+Math.sin(i)*11,32,38,i%2?'#183e49':'#7bb069',i);
    }],
    snackBoard:[256,337,(ctx,w,h)=>{
      board(ctx,w,h,'#223c3d','#b79364',8);
      line(ctx,'C A F É',w*.5,44,43,w*.84,iv,SERIF);
      ctx.fillStyle='#debd88';ctx.fillRect(27,82,w-54,3);
      for(const [i,item] of ['Chai','Cold coffee','Sandwich','Noodles','Toast'].entries()){
        line(ctx,item,w*.5,117+i*42,29,w*.74,i%2?iv:'#f0d1a1',LATIN);
      }
    }],
    cups:[417,110,(ctx,w,h)=>{
      board(ctx,w,h,'#354f41','#ddc6a4',4);
      line(ctx,'FRESHLY  BREWED',w*.5,38,40,w*.89,'#f3ddb7',SERIF);
      line(ctx,'CHAI    /    COFFEE',w*.5,81,31,w*.78,iv,LATIN);
    }],
    coffee: title('NESCAFÉ',iv,'#b11522'),
    walk: title('Walk in Café',iv,'#1d4143'),
    gol: title('GOL  CANTEEN',iv,'#762e20'),
    vita: [260,222,(ctx,w,h)=>{
      board(ctx,w,h,iv);
      ctx.fillStyle='#287fc5';ctx.beginPath();ctx.moveTo(0,92);ctx.quadraticCurveTo(111,12,w,96);
      ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.fill();
      line(ctx,'दूध',w/2,33,42,w*.7,marine,HINDI);
      line(ctx,'Vita',w/2,130,84,w*.88,iv,SERIF,'bold italic');
      line(ctx,'Milk  •  Lassi  •  Curd',w/2,198,22,w*.87,iv,LATIN);
    }],
    marketLunch:[328,206,(ctx,w,h)=>{
      board(ctx,w,h,'#075f83',iv,4);
      line(ctx,'LUNCH FEAST',w*.5,38,53,w*.944,iv,NARROW);
      line(ctx,'CHOOSE FROM OUR MENU',w*.5,82,27,w*.948,iv,NARROW);
      for(const [i,text] of ['PIZZA','SIDES','DRINKS'].entries()){
        ctx.fillStyle='#bd313a';ctx.fillRect(10+104*i,105,98,87);
        ctx.fillStyle='#e4bd83';
        const x=59+104*i;
        if(i===0){
          ctx.beginPath();ctx.arc(x,133,24,0,Math.PI*2);ctx.fill();
          ctx.fillStyle='#e47c3b';ctx.beginPath();ctx.arc(x,133,19,0,Math.PI*2);ctx.fill();
          for(let j=0;j<9;j++){
            ctx.fillStyle=j%2?'#468456':'#ad3b29';
            ctx.fillRect(x+Math.cos(j*2.38)*j*1.9-2,131+Math.sin(j*2.38)*j*1.9,5,5);
          }
        }else if(i===1){
          for(let j=0;j<3;j++)ctx.fillRect(x-24,114+13*j,48,10);
        }else{
          ctx.fillRect(x-15,113,30,39);
          ctx.fillStyle='#07749b';ctx.fillRect(x-13,118,26,30);
          ctx.fillStyle=iv;ctx.fillRect(x-13,128,26,8);
        }
        line(ctx,text,x,177,24,89,iv,NARROW);
      }
    }],
    pizza: [512,104,(ctx,w,h)=>{
      board(ctx,w,h,'#08638a',iv,3);
      ctx.fillStyle = '#bc2735';ctx.fillRect(3,3,229,98);
      line(ctx,"Domino’s",116,32,42,205,iv,LATIN);
      line(ctx,'LUNCH FEAST',116,78,36,205,iv,NARROW);
      line(ctx,'DINE IN',370,30,36,220,'#f7cb93',NARROW);
      line(ctx,'11 AM – 3 PM',370,78,37,220,iv,NARROW);
    }],
    sbi: [672,119,(ctx,w,h)=>{
      board(ctx,w,h,'#1b4376',iv,3);
      ctx.fillStyle='#64caed';ctx.beginPath();ctx.arc(66,59,43,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#1b4376';ctx.beginPath();ctx.arc(66,70,10,0,Math.PI*2);ctx.fill();ctx.fillRect(62,70,8,35);
      line(ctx,'SBI',183,66,81,129,iv,LATIN);
      line(ctx,'भारतीय स्टेट बैंक',451,34,37,366,iv,HINDI);
      line(ctx,'STATE BANK OF INDIA',451,85,38,368,iv,NARROW);
    }],
    postOffice: [544,112,(ctx,w,h)=>{
      board(ctx,w,h,'#af1b24',iv,3);
      line(ctx,'भारतीय डाक',w/2,30,42,w*.85,'#ffdc55',HINDI);
      line(ctx,'INDIA POST',w/2,82,46,w*.9,iv,LATIN);
    }],
    alaknandaHindi:[491,96,(ctx,w,h)=>{
      board(ctx,w,h,iv,'#a19d8f',4);
      line(ctx,'अलकनंदा भवन',w*.5,55,68,w*.865,'#392c29',HINDI);
    }],
    cauveryCurtains:[93,264,(ctx,w,h)=>{
      for(let i=0;i<w;i++){
        const l=29+10*Math.sin(i*.309)+4*Math.cos(i*.54);
        ctx.fillStyle='hsl(204,48%,'+l+'%)';ctx.fillRect(i,0,1,h);
      }
      for(let i=0;i<4;i++){
        const x=i*31;
        ctx.beginPath();
        for(let j=0;j<=h;j++)ctx.lineTo(x+9*Math.sin(j*.062),j);
        ctx.strokeStyle='#8bacb6';ctx.lineWidth=1.54;ctx.stroke();
        for(let j=0;j<11;j++){
          const y=14+j*25;
          ctx.fillStyle=j%2?'#75959b':'#b2c1be';
          ctx.beginPath();ctx.ellipse(x+9*Math.sin(y*.062),y,4,11,j%2?.64:-.64,0,Math.PI*2);ctx.fill();
        }
      }
    }],
    alaknanda:[532,136,(ctx,w,h)=>{
      board(ctx,w,h,'#233e63',iv,4);
      line(ctx,'अलकनंदा भवन',w*.5,47,53,w*.875,iv,HINDI);
      line(ctx,'ALAKNANDA BHAWAN',w*.5,102,47,w*.87,iv,NARROW);
    }],
    bhagirathi:[576,164,(ctx,w,h)=>{
      board(ctx,w,h,'#e1e5ed','#243348',7);
      line(ctx,'भागीरथी भवन',w*.5,52,64,w*.84,'#15203a',HINDI);
      line(ctx,'BHAGIRATHI BHAWAN',w*.5,121,62,w*.901,'#121d35',NARROW);
    }],
    cauvery:[448,79,(ctx,w,h)=>{
      line(ctx,'CAUVERY BHAWAN',w*.5,43,62,w*.933,iv,SERIF);
    }],
    cauveryHindi:[448,102,(ctx,w,h)=>{
      line(ctx,'कावेरी भवन',w*.5,59,71,w*.925,iv,HINDI);
    }],
    kalpana:[778,86,(ctx,w,h)=>{
      line(ctx,'KALPANA CHAWLA HOSTEL',w*.5+3,50,74,w*.93,'#f7f5ea',NARROW);
      line(ctx,'KALPANA CHAWLA HOSTEL',w*.5,47,74,w*.93,'#646b70',NARROW);
    }],
    kalpanaHindi:[701,106,(ctx,w,h)=>{
      line(ctx,'कल्पना चावला छात्रावास',w*.5,62,71,w*.944,'#6f7476',HINDI);
    }],
    vivekanandaHindi: [668,154,(ctx,w,h)=>{
      board(ctx,w,h,'#156397','#f6f3ea',5);
      line(ctx,'विवेकानन्द भवन',w*.5,61,77,w*.87,iv,HINDI);
      line(ctx,'VIVEKANAND BHAWAN   •   HOSTEL NO. 11',w*.5,123,38,w*.878,iv,NARROW);
    }],
    // Hall names and entrance plaques. Newer wording on the exam porch
    // from the drone's low approach, clip 0018.
    examination: [896,208,(ctx,w,h)=>{
      board(ctx,w,h,'#dde4e6','#9caebe',7);
      ctx.strokeStyle='#8a9ba5';ctx.lineWidth=2.5;
      for (let i=0;i<6;i++) {ctx.beginPath();ctx.arc(818,51,9+i*5,0,Math.PI*2);ctx.stroke();}
      for(let i=0;i<5;i++)ctx.strokeRect(25+i*16,20+i*7,72,43);
      ctx.fillStyle='#8a9ba5';ctx.fillRect(132,93,605,3);
      line(ctx,'EXAMINATION HALL',w/2,57,56,w*.62,'#16273c',NARROW);
      line(ctx,'DEPARTMENT OF ARCHITECTURE AND PLANNING',w/2,150,53,w*.94,'#172433',NARROW);
    }],
    senate: title('SENATE HALL','#eeeade',null,796),
    jubileeHall: title('JUBILEE HALL','#faf4d6',null,714),
    hallWelcome:title('W E L C O M E','#f8f6e3',null,592),
    stageScreen:[658,297,(ctx,w,h)=>{
      // An original event slide for the virtual institute auditorium.
      board(ctx,w,h,'#0d1e37');
      ctx.strokeStyle='#276979';ctx.lineWidth=2;
      for(let i=0;i<30;i++){
        ctx.beginPath();ctx.ellipse(65,285,80+i*13,59+i*3,-.72,0,Math.PI*2);ctx.stroke();
      }
      ctx.strokeStyle='#6d412f';
      for(let i=0;i<22;i++){
        ctx.beginPath();ctx.ellipse(628,218,129+i*14,55+i*4,.825,0,Math.PI*2);ctx.stroke();
      }
      crest(ctx,57,59,35,'#f9ddbd');
      line(ctx,'NATIONAL INSTITUTE OF TECHNOLOGY',240,47,19,270,'#f9ddbd',NARROW);
      line(ctx,'K U R U K S H E T R A',201,72,17,190,'#f9ddbd',NARROW);
      line(ctx,'TECHSPARDHA',w*.5,157,87,592,'#f6efe3',NARROW);
      line(ctx,'J U B I L E E     H A L L',w*.5,232,30,338,'#ffa858',NARROW);
    }],
    healthCentre: [796,144,(ctx,w,h)=>{
      board(ctx,w,h,'#185896','#f6f1da',5);
      crest(ctx,72,74,43,iv);
      line(ctx,'HEALTH CENTRE',w*.56,53,84,w*.788,iv,LATIN);
      line(ctx,'NATIONAL INSTITUTE OF TECHNOLOGY KURUKSHETRA',w*.56,110,38,w*.803,iv,NARROW);
    }],
    eklavyaName:title('EKLAVYA BHAWAN','#6f2721','#ebe4d6',422),
    hostelFive:title('HOSTEL No. 5','#24282d','#ede9e3',288),
    hostelThree:[247,144,(ctx,w,h)=>{
      board(ctx,w,h,'#ebe8db',marine,3);
      line(ctx,'छात्रावास',w*.5,32,36,218,'#85251d',HINDI);
      line(ctx,'HOSTEL',w*.5,82,41,221,marine,NARROW);
      line(ctx,'No. 3',w*.5,121,32,128,marine,NARROW);
    }],
    flagPlaque:[314,278,(ctx,w,h)=>{
      board(ctx,w,h,'#2a2829','#bbb3a7',6);
      crest(ctx,w*.5,60,41,'#ebd8aa');
      line(ctx,'NATIONAL FLAG',w*.5,130,39,280,'#eddfc1',NARROW);
      line(ctx,'72 FEET',w*.5,178,36,247,'#d4c59e',SERIF);
      line(ctx,'7 NOVEMBER 2024',w*.5,237,25,262,'#e9e5d7',NARROW);
    }],
    guestHouse: [792,131,(ctx,w,h)=>{
      board(ctx,w,h,'#4886a2');
      crest(ctx,61,66,42,iv);
      line(ctx,'GUEST HOUSE',w*.56,48,95,w*.8,iv,LATIN);
      line(ctx,'NATIONAL INSTITUTE OF TECHNOLOGY KURUKSHETRA',w*.56,108,39,w*.84,iv,NARROW);
    }],
    goldenStone: [355,274,(ctx,w,h)=>{
      board(ctx,w,h,'#efe5ce');
      crest(ctx,w/2,63,52);
      ['GOLDEN JUBILEE','ADMINISTRATIVE','BUILDING'].forEach((label,i)=>line(ctx,label,w/2,144+49*i,41,w*.91,'#792c22',NARROW));
    }],
    read: title('READING  ROOM',iv,marine),
    quiet: [178,180,(ctx,w,h)=>{
      board(ctx,w,h,iv,'#2667a2',6);
      line(ctx,'कृपया',w/2,42,39,145,marine,HINDI);
      line(ctx,'शांत रहें',w/2,89,39,145,marine,HINDI);
      line(ctx,'SILENCE',w/2,142,42,145,'#9f2620',LATIN);
    }],
    hostel6:hostelArrow('FANIBHUSHAN BHAWAN',6),
    fanibhushanPanel:[432,226,(ctx,w,h)=>{
      board(ctx,w,h,'#edece3');
      line(ctx,'FANIBHUSHAN',w/2,65,82,w*.934,'#212124',NARROW);
      line(ctx,'BHAWAN',w/2,164,82,w*.742,'#212124',NARROW);
    }],
    hostelSix:[432,226,(ctx,w,h)=>{
      board(ctx,w,h,'#edece3');
      line(ctx,'HOSTEL',w/2,65,88,w*.815,'#212124',NARROW);
      line(ctx,'No.-6',w/2,164,89,w*.684,'#212124',NARROW);
    }],
    shrine:[352,74,(ctx,w,h)=>{
      line(ctx,'जय माता दी',w*.5,h*.55,59,w*.97,'#b2281d',HINDI);
    }],
    fanibhushan: [680,119,(ctx,w,h)=>{
      board(ctx,w,h,'#216bb8');
      line(ctx,'FANIBHUSHAN BHAWAN',w/2,43,62,w*.918,iv,NARROW);
      line(ctx,'HOSTEL No. 6',w/2,96,37,w*.45,iv,NARROW);
    }],
    girivarArrow:hostelArrow('GIRIVAR BHAWAN',7),
    indivarArrow:hostelArrow('INDIVAR BHAWAN',9),
    coffeeMenu:title('Espresso    •    Cappuccino    •    Cold coffee',iv,'#342721',719),
    walkMenu:title('Sandwiches    •    Shakes    •    Iced tea',iv,'#806244',686),
    girivar: [570,126,(ctx,w,h)=>{
      board(ctx,w,h,'#17294d','#9b9fa2',4);
      line(ctx,'GIRIVAR BHAWAN',w*.5,43,51,w*.92,iv,NARROW);
      line(ctx,'HOSTEL No. 7',w*.5,97,31,w*.48,iv,NARROW);
    }],
    harihar: [634,143,(ctx,w,h)=>{
      board(ctx,w,h,'#233b6f',iv,4);
      crest(ctx,74,70,48,iv);
      line(ctx,'HARIHAR BHAWAN',w*.59,51,56,w*.76,iv,NARROW);
      line(ctx,'HOSTEL No. 8',w*.59,111,34,w*.53,iv,LATIN);
    }],
    athletic: title('INDOOR BADMINTON HALL',iv,marine,800),
    atm: shop('STATE BANK OF INDIA','एटीएम       •       SBI ATM','#0974a4','#143867',iv),
    // Only the layout of the artwork is estimated. Strokes stand in for
    // print which was too small to decipher without inventing notices.
    notice: [408,272,(ctx,w,h)=>{
      board(ctx,w,h,'#155045','#9b7955',10);
      for(let i=0;i<7;i++) {
        ctx.save();
        ctx.translate(15+(i%4)*96+(i>3?44:0),15+Math.floor(i/4)*116);
        ctx.rotate(Math.sin(i*3.9)*.085);
        board(ctx,80,109,['#e4dcd4','#c0d9ed','#f0e8c1'][i%3]);
        ctx.fillStyle='#9b3a26';ctx.fillRect(36,2,6,5);
        print(ctx,8,17,60,1,13,'#414e63');
        print(ctx,8,30,63,9,7);
        ctx.restore();
      }
    }],
    openGym: shop('OPEN AIR GYM','PHYSICAL EDUCATION    /    SPORTS',navy),
    swimBoard: shop('SWIMMING POOL','NIT KURUKSHETRA',blue),
    changingRooms: title('CHANGING ROOMS',iv,navy,396),
    badmintonOpen: title('BADMINTON COURTS',iv,navy,409),
    badmintonHall: shop('INDOOR BADMINTON HALL','NIT KURUKSHETRA',navy),
    ...Object.fromEntries([3,5,7].map(h=>['dive'+h,title(h+' m',iv,blue,178)])),
    ...Object.fromEntries(Array.from({length:10},(_,i)=>['lane'+i,[67,67,(ctx,w,h)=>{
      board(ctx,w,h,iv,'#163762',3);
      line(ctx,String(i+1),w*.5,36,59,w*.915,'#163762',NARROW);
    }]])),
    campusPosters: [256,358,(ctx,w,h)=>{
      board(ctx,w,h,'#efdeae',iv,6);
      ctx.fillStyle='#c45033';ctx.beginPath();ctx.arc(128,140,91,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#173954';ctx.fillRect(7,156,242,112);
      ctx.fillStyle='#f3cf84';
      for(let i=0;i<7;i++)ctx.fillRect(34+28*i,127+19*Math.sin(i*2.6),19,58);
      line(ctx,'NIT',w/2,224,46,w*.75,iv,LATIN);
      line(ctx,'KURUKSHETRA',w/2,295,29,w*.86,navy,LATIN);
      print(ctx,44,321,166,2,9,marine);
    }],
  };
}
