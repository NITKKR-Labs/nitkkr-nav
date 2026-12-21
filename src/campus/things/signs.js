// The campus shares one lettering atlas. Large signs use the highest
// resolution that fits the fixed mobile GPU budget. See architecture/boards.js
// for entrance lettering, shop boards and representative notice layouts.
import { campusBoards } from '../architecture/boards.js';
import * as THREE from 'three';

const LATIN = '"DejaVu Sans", "Noto Sans", Arial, sans-serif';
const NARROW = '"DejaVu Sans Condensed", "Arial Narrow", "Noto Sans", Arial, sans-serif';
const SERIF = '"DejaVu Serif", "Noto Serif", Georgia, serif';
const HINDI = '"Noto Sans Devanagari", "Nirmala UI", "Mangal", sans-serif';
const INSTITUTE_HI = 'राष्ट्रीय प्रौद्योगिकी संस्थान, कुरुक्षेत्र';

/** One line of words, shrunk until it fits the width given. `y` is its middle. */
function line(ctx, words, x, y, size, width, colour, font, weight = 'bold', align = 'center') {
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  // A stable font size caches shaping across the entire atlas, including
  // Devanagari clusters. Scale both axes together to preserve letterforms.
  ctx.font = weight+' 100px '+font;
  const factor=Math.max(.06,Math.min(size/100,width/Math.max(1,ctx.measureText(words).width)));
  ctx.save();
  ctx.translate(x,y);ctx.scale(factor,factor);
  ctx.fillText(words,0,0);
  ctx.restore();
}

/** Rows of grey strokes where small print is. */
function print(ctx, x, y, w, rows, pitch, colour = '#8a8a86') {
  ctx.fillStyle = colour;
  for (let r = 0; r < rows; r++) ctx.fillRect(x, y + r * pitch, w * (r % 4 === 3 ? 0.6 : 1), Math.max(1, pitch * 0.32));
}

/** An arrow of the road-sign kind: a shaft and a head, turned a way. */
function arrow(ctx, x, y, s, bent, flip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -s : s, s);
  ctx.beginPath();
  // (pointing left; `bent` gives it a leg down, as for a turning)
  ctx.moveTo(-1, 0);
  ctx.lineTo(-0.35, -0.5);
  ctx.lineTo(-0.35, -0.17);
  ctx.lineTo(1, -0.17);
  if (bent) {
    ctx.lineTo(1, 0.8);
    ctx.lineTo(0.62, 0.8);
    ctx.lineTo(0.62, 0.17);
  } else ctx.lineTo(1, 0.17);
  ctx.lineTo(-0.35, 0.17);
  ctx.lineTo(-0.35, 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A stylised gear, inner rings, central mark and ribbon at sign scale. */
function crest(ctx, x, y, r, colour) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(r,r);
  ctx.strokeStyle = colour;
  ctx.lineJoin = 'round';
  ctx.lineWidth = .046;
  ctx.beginPath();
  for(let i=0;i<72;i++) {
    const a=i*Math.PI/36;
    const t = i%4<2 ? .96 : .83;
    ctx.lineTo(Math.cos(a)*t, Math.sin(a)*t);
  }
  ctx.closePath();
  ctx.stroke();
  for (const t of [.51,.75]) {
    ctx.beginPath();
    ctx.arc(0,0,t,0,Math.PI*2);
    ctx.stroke();
  }
  for(let i=0;i<24;i++) {
    ctx.rotate(Math.PI/12);
    ctx.fillStyle=colour;
    ctx.fillRect(-.027,.579,.056,.087);
  }
  ctx.lineWidth=.058;
  ctx.beginPath();
  ctx.moveTo(-.38,.13);ctx.lineTo(0,.32);ctx.lineTo(.38,.13);
  ctx.moveTo(-.34,-.03);ctx.lineTo(0,.16);ctx.lineTo(.34,-.03);
  ctx.moveTo(0,-.4);ctx.lineTo(0,.1);ctx.moveTo(-.12,-.29);ctx.lineTo(0,-.18);ctx.lineTo(.12,-.29);
  ctx.moveTo(-1,.69);ctx.lineTo(-.86,.9);ctx.lineTo(-.99,1.02);ctx.lineTo(.99,1.02);
  ctx.lineTo(.86,.9);ctx.lineTo(1,.69);
  ctx.stroke();
  ctx.restore();
}

/** A long thin arrow lying level, its middle at (x, y): `long` from tail to tip, pointing right or left. */
function pointer(ctx, x, y, long, thick, right) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(right ? 1 : -1, 1);
  ctx.beginPath();
  ctx.moveTo(-long / 2, -thick / 2);
  ctx.lineTo(long / 2 - thick * 2.4, -thick / 2);
  ctx.lineTo(long / 2 - thick * 2.4, -thick * 1.5);
  ctx.lineTo(long / 2, 0);
  ctx.lineTo(long / 2 - thick * 2.4, thick * 1.5);
  ctx.lineTo(long / 2 - thick * 2.4, thick / 2);
  ctx.lineTo(-long / 2, thick / 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * A hostel's direction board, as every one of them is (the institute's photographs, web-refs hostels-other and
 * h7-girivar): a blue sheet, the name in white capitals, the number under it, a white arrow under that.
 */
const hostelBoard = (name, number) => [502, 258, (ctx, w, h) => {
  ctx.fillStyle = '#22388f';
  ctx.fillRect(0, 0, w, h);
  // Taller capitals imitate the condensed painted road lettering.
  ctx.save();
  ctx.scale(1,1.24);
  line(ctx, name, w / 2, h * 0.29 / 1.24, 78, w * 0.914, '#f8f9fe', NARROW);
  line(ctx, number, w / 2, h * 0.56 / 1.24, 48, w * 0.52, '#f8f9fe', NARROW);
  ctx.restore();
  ctx.fillStyle = '#eef0f2';
  pointer(ctx, w / 2, h * 0.8, w * 0.46, h * (number==='HOSTEL No. 2'?.064:.04), true);
}];

const board = (ctx, w, h, colour, edge, rim = 0) => {
  ctx.fillStyle = edge ?? colour;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = colour;
  ctx.fillRect(rim, rim, w - 2 * rim, h - 2 * rim);
};

// [pixels wide, pixels high, what is drawn]. Where each was read is beside it: the drone's clip and second.
const SIGNS = {
  ...campusBoards({line,board,crest,print,LATIN,NARROW,SERIF,HINDI}),
  // the gate's canopy, raised letters on its fascia (clip 0001, 106 s)
  gateName: [2040, 190, (ctx, w, h) => {
    for(const [dx,dy,col] of [[6,7,'#302422'],[3,4,'#81592c'],[1,-2,'#fff4d8'],[0,1,'#dfbd89']]){
      line(ctx,INSTITUTE_HI,w/2+dx,h*.29+dy,86,w*.606,col,HINDI);
      line(ctx,'NATIONAL INSTITUTE OF TECHNOLOGY, KURUKSHETRA',w/2+dx,h*.741+dy,78,w*.978,col,NARROW);
    }
  }],
  // the main building's name band over its porch, white on blue, and the white strip under it (web-refs/findings.md,
  // section 6; main-building/main-building-front-palms-day.jpg for the two boards)
  mainName: [2040, 232, (ctx, w, h) => {
    board(ctx, w, h, '#61adcd');
    line(ctx, INSTITUTE_HI, w / 2, h * 0.29, 96, w * 0.5, '#f4f5f2', HINDI);
    line(ctx, 'NATIONAL INSTITUTE OF TECHNOLOGY, KURUKSHETRA', w / 2, h * 0.73, 84, w * 0.9, '#f4f5f2', LATIN);
  }],
  mainUnder: [2040, 142, (ctx, w, h) => {
    board(ctx, w, h, '#f1f1ee');
    line(ctx, '( INSTITUTION OF NATIONAL IMPORTANCE )', w / 2, h * 0.52, 78, w * 0.62, '#1c1c20', LATIN);
  }],
  // the white panel in the granite wall south of the gate (clip 0001, 40 s)
  gatePanel: [1024, 320, (ctx, w, h) => {
    ctx.fillStyle = '#efede6';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.3);
    ctx.quadraticCurveTo(w / 2, -h * 0.26, w, h * 0.3);
    ctx.lineTo(w, h);
    ctx.fill();
    line(ctx, INSTITUTE_HI, w / 2, h * 0.36, 66, w * 0.6, '#6a625c', HINDI);
    line(ctx, 'NATIONAL INSTITUTE OF TECHNOLOGY', w / 2, h * 0.62, 56, w * 0.84, '#6a625c', LATIN);
    line(ctx, 'KURUKSHETRA', w / 2, h * 0.84, 56, w * 0.5, '#6a625c', LATIN);
  }],
  gateCrest: [232, 232, (ctx, w, h) => {
    crest(ctx, w / 2 + 3, h / 2 + 4, w * 0.452, '#44251a');
    crest(ctx, w / 2, h / 2, w * 0.452, '#dfbf8d');
  }],
  in: [120, 60, (ctx, w, h) => {
    board(ctx, w, h, '#e9e7e0');
    line(ctx, 'IN', w / 2, h / 2, 44, w * 0.8, '#1b1b1b', LATIN);
  }],
  out: [120, 60, (ctx, w, h) => {
    board(ctx, w, h, '#e9e7e0');
    line(ctx, 'OUT', w / 2, h / 2, 44, w * 0.8, '#1b1b1b', LATIN);
  }],
  // the barricades' boards (clip 0005, 20 s and 78 s)
  stop: [512, 330, (ctx, w, h) => {
    board(ctx, w, h, '#ecebe6');
    line(ctx, 'STOP', w / 2, h * 0.54, 230, w * 0.84, '#c3202c', NARROW);
  }],
  nit: [256, 90, (ctx, w, h) => {
    board(ctx, w, h, '#ecebe6');
    line(ctx, 'NIT', w / 2, h * 0.55, 70, w * 0.6, '#c3202c', LATIN);
  }],
  // the box on the post at the west junction (clip 0007, 0 s)
  nitBox: [450, 250, (ctx, w, h) => {
    board(ctx, w, h, '#f0efea');
    line(ctx, 'NIT', w / 2, h * 0.54, 190, w * 0.86, '#c41f33', SERIF);
  }],
  // the board beside the tank: its heading read, its small print not (clip 0005, 54 s)
  tankBoard: [640, 520, (ctx, w, h) => {
    board(ctx, w, h, '#f1f0ec', '#bdbdb8', 8);
    line(ctx, 'NATIONAL INSTITUTE OF TECHNOLOGY KURUKSHETRA', w / 2, 44, 26, w * 0.78, '#55504c', LATIN);
    line(ctx, 'TANK T-55', w / 2, 80, 24, w * 0.3, '#55504c', LATIN);
    line(ctx, 'History', w * 0.24, 112, 20, w * 0.2, '#55504c', LATIN, 'normal');
    for (let block = 0; block < 4; block++) print(ctx, 40, 138 + block * 92, 270, 5 + (block % 2), 14);
    ctx.strokeStyle = '#a5a5a0';
    ctx.lineWidth = 1.5;
    for (let r = 0; r <= 14; r++) {
      ctx.beginPath();
      ctx.moveTo(350, 140 + r * 25);
      ctx.lineTo(610, 140 + r * 25);
      ctx.stroke();
      if (r < 14) print(ctx, 366, 150 + r * 25, 80, 1, 8);
      if (r < 14) print(ctx, 490, 150 + r * 25, 90, 1, 8);
    }
    for (const x of [350, 465, 610]) {
      ctx.beginPath();
      ctx.moveTo(x, 140);
      ctx.lineTo(x, 490);
      ctx.stroke();
    }
  }],
  // on the tank itself (clip 0005, 34 s to 54 s)
  army: [300, 56, (ctx, w, h) => line(ctx, 'INDIAN ARMY', w / 2, h / 2, 46, w * 0.96, '#f2f0ea', NARROW)],
  n220: [150, 64, (ctx, w, h) => line(ctx, '220', w / 2, h / 2, 58, w * 0.9, '#f2f0ea', LATIN)],
  disc40: [72, 72, (ctx, w, h) => {
    ctx.fillStyle = '#e8c21c';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 1, 0, Math.PI * 2);
    ctx.fill();
    line(ctx, '40', w / 2, h * 0.54, 40, w * 0.7, '#161616', LATIN);
  }],
  // the Golden Jubilee Administrative Building: the board on its tower and the red plaque under it (clip 0004,
  // 104 s). The plaque's Hindi line is too worn to read and is left as strokes.
  adminTop: [1536, 200, (ctx, w, h) => {
    board(ctx, w, h, '#efeee9', '#c9c8c2', 5);
    ctx.fillStyle = '#7a1c2a';
    line(ctx, '50', 96, h * 0.52, 84, 130, '#7a1c2a', SERIF);
    crest(ctx, w - 100, h / 2, 70, '#4a4744');
    line(ctx, 'राष्ट्रीय प्रौद्योगिकी संस्थान कुरुक्षेत्र', w / 2, h * 0.31, 78, w * 0.62, '#6a1722', HINDI);
    line(ctx, 'NATIONAL INSTITUTE OF TECHNOLOGY KURUKSHETRA', w / 2, h * 0.74, 60, w * 0.7, '#6a1722', NARROW);
  }],
  adminPlaque: [1024, 150, (ctx, w, h) => {
    board(ctx, w, h, '#7d1a26');
    crest(ctx, 60, h / 2, 34, '#b89a4a');
    print(ctx, 330, h * 0.2, 380, 2, 16, '#b89a4a');
    line(ctx, 'GOLDEN JUBILEE ADMINISTRATIVE BUILDING', w * 0.54, h * 0.68, 50, w * 0.8, '#c7a850', NARROW);
  }],
  // the hoarding inside the gate (clip 0001, 120 s)
  welcome: [768, 512, (ctx, w, h) => {
    board(ctx, w, h, '#f3f3f0', '#9fc0cf', 12);
    crest(ctx, w / 2, 150, 78, '#4a4744');
    line(ctx, 'NATIONAL INSTITUTE OF TECHNOLOGY', w / 2, 290, 44, w * 0.86, '#2f4f9a', LATIN);
    line(ctx, 'KURUKSHETRA', w / 2, 340, 44, w * 0.4, '#2f4f9a', LATIN);
    line(ctx, 'Welcomes You', w / 2, 428, 76, w * 0.7, '#9a1d2c', SERIF);
  }],
  // by the employees' car park (clip 0005, 152 s)
  parking: [256, 200, (ctx, w, h) => {
    board(ctx, w, h, '#eeede8', '#333', 5);
    line(ctx, 'PARKING', w / 2, 52, 50, w * 0.84, '#1b1b1b', LATIN);
    line(ctx, 'FOR', w / 2, 100, 26, w * 0.3, '#b3202a', LATIN);
    line(ctx, 'EMPLOYEES / VISITORS', w / 2, 146, 26, w * 0.86, '#1b1b1b', NARROW);
  }],
  // the direction board on the main road's north side (clip 0005, 152 s)
  direction: [768, 384, (ctx, w, h) => {
    board(ctx, w, h, '#ecebe6', '#2a2a2a', 9);
    ctx.fillStyle = '#7c1f2a';
    arrow(ctx, 110, 92, 46, true, false);
    arrow(ctx, 110, 192, 46, false, false);
    arrow(ctx, 110, 300, 46, true, true);
    line(ctx, 'इन्स्टीटयूट', 215, 86, 98, 500, '#141414', HINDI, 'bold', 'left');
    line(ctx, 'जुबली हाल', 215, 190, 98, 500, '#141414', HINDI, 'bold', 'left');
    line(ctx, 'के. यू. के. गेट', 215, 296, 98, 500, '#141414', HINDI, 'bold', 'left');
  }],
  // the speed board east of the west junction (clip 0005, 204 s)
  speed: [192, 256, (ctx, w, h) => {
    board(ctx, w, h, '#e9bf17', '#1b1b1b', 5);
    line(ctx, 'SPEED', w / 2, 40, 40, w * 0.8, '#1b1b1b', LATIN);
    ctx.fillStyle = '#f2f1ec';
    ctx.beginPath();
    ctx.arc(w / 2, 128, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c3202c';
    ctx.lineWidth = 10;
    ctx.stroke();
    line(ctx, '30', w / 2, 131, 56, 80, '#1b1b1b', LATIN);
    line(ctx, 'LIMIT', w / 2, 220, 40, w * 0.8, '#1b1b1b', LATIN);
  }],
  // the sports complex: the board over its porch (clip 0008, 80 s) and the letters along its east parapet (clip
  // 0009, 102 s)
  sportsComplex: [1024, 140, (ctx, w, h) => {
    board(ctx, w, h, '#2f5f96');
    crest(ctx, h * 0.45, h / 2, h * 0.33, '#e9ecef');
    line(ctx, 'SPORTS COMPLEX', w * 0.56, h * 0.4, 110, w * 0.8, '#eef0f2', LATIN);
    line(ctx, 'NATIONAL INSTITUTE OF TECHNOLOGY KURUKSHETRA', w * 0.56, h * 0.82, 40, w * 0.8, '#eef0f2', LATIN);
  }],
  physicalEducation: [1024, 70, (ctx, w, h) => {
    board(ctx, w, h, '#17233f');
    line(ctx, 'PHYSICAL EDUCATION & SPORTS', w / 2, h * 0.54, 84, w * 0.96, '#eef0f2', LATIN);
  }],
  // the tall board at the mouth of the sports complex's drive (clip 0008, 20 s)
  sportsFacilities: [360, 720, (ctx, w, h) => {
    board(ctx, w, h, '#1f4f9a', '#0d0f14', 10);
    line(ctx, 'SPORTS COMPLEX', w / 2, 52, 40, w * 0.84, '#f2f4f5', NARROW);
    line(ctx, 'NIT Kurukshetra', w / 2, 96, 30, w * 0.7, '#f2f4f5', LATIN);
    line(ctx, 'Facilities', w * 0.3, 150, 30, w * 0.4, '#e9d24a', LATIN);
    ['Athletics', 'Ball Badminton', 'Badminton', 'Basketball', 'Chess', 'Cricket', 'Football', 'Gymnasium', 'Handball', 'Kabaddi & Kho-Kho', 'Lawn Tennis', 'Swimming Pool'].forEach((game, i) => line(ctx, game, w / 2, 200 + i * 42, 28, w * 0.8, '#f2f4f5', LATIN));
  }],
  // the library's board over its door, and the market's on its front (web-refs/images/library and market: the
  // market's read at low resolution)
  library: [560, 221, (ctx, w, h) => {
    board(ctx, w, h, '#1f55b5', '#e6e8ee', 6);
    line(ctx, 'केंद्रीय पुस्तकालय', w / 2, h * 0.3, 96, w * 0.86, '#f2f4f5', HINDI);
    line(ctx, 'CENTRAL LIBRARY', w / 2, h * 0.72, 86, w * 0.88, '#f2f4f5', NARROW);
  }],
  market: [800, 95, (ctx, w, h) => {
    board(ctx, w, h, '#2a5fa8');
    line(ctx, 'NIT MARKET COMPLEX', w / 2, h * 0.54, 92, w * 0.92, '#f2f4f5', NARROW);
  }],
  // hostel boards: Bhishma Bhawan's on its parapet (clip 0019, 48 s); Visvesvaraya Bhawan's and Vivekananda
  // Bhawan's over their doors (the institute's photographs, h8-refs/h8-round1/All-Hostels-f.pdf)
  bhishma: [480, 150, (ctx, w, h) => {
    board(ctx, w, h, '#22388f', '#e6e8ee', 6);
    line(ctx, 'BHISHMA BHAWAN', w / 2, h * 0.36, 70, w * 0.86, '#eef0f2', NARROW);
    line(ctx, '(HOSTEL NO. 2)', w / 2, h * 0.74, 46, w * 0.5, '#eef0f2', NARROW);
  }],
  visvesvaraya: [600, 200, (ctx, w, h) => {
    board(ctx, w, h, '#2f6fc0', '#dfe6ee', 6);
    line(ctx, 'VISVESVARAYA BHAWAN', w / 2, h * 0.4, 84, w * 0.9, '#f2f4f5', NARROW);
    line(ctx, 'HOSTEL No. 10', w / 2, h * 0.76, 44, w * 0.4, '#f2f4f5', LATIN);
  }],
  vivekanand: [600, 227, (ctx, w, h) => {
    board(ctx, w, h, '#2f6fc0', '#dfe6ee', 6);
    line(ctx, 'VIVEKANAND BHAWAN', w / 2, h * 0.32, 88, w * 0.9, '#f2f4f5', NARROW);
    line(ctx, 'HOSTEL No. 11', w / 2, h * 0.62, 44, w * 0.4, '#f2f4f5', LATIN);
    line(ctx, 'BLOCK - B', w / 2, h * 0.84, 40, w * 0.3, '#f2f4f5', LATIN);
  }],
  // the hostels' direction boards by their roads, each as the institute photographed it (web-refs hostels-other/,
  // h7-girivar/h7-gate-name-board-institute.jpg). The inferred residence
  // approaches are marked as such in data/things.json.
  hostel1: hostelBoard('ABHIMANYU BHAWAN', 'HOSTEL No. 1'),
  hostel5: hostelBoard('EKLAVYA BHAWAN', 'HOSTEL No. 5'),
  hostel2: hostelBoard('BHISHMA BHAWAN', 'HOSTEL No. 2'),
  hostel3: [502,258,(ctx,w,h)=>{
    ctx.fillStyle='#203383'; ctx.fillRect(0,0,w,h);
    ['CHAKRADHAR','BHAWAN','HOSTEL NO. 3'].forEach((t,i)=>
      line(ctx,t,w*.5,h*(.235+i*.264),55,w*.897,'#f7f7fc',NARROW));
  }],
  hostel4: hostelBoard('DRONACHARYA BHAWAN', 'HOSTEL No. 4'),
  hostel7: hostelBoard('GIRIVAR BHAWAN', 'HOSTEL No. 7'),
  // Harihar Bhawan's two: the rust-brown sheet tied to its railing, arrow to the left (web-refs
  // h8-harihar/h8-direction-board-on-railing.jpg), and the grey-beige board on a post by the wall, whose small
  // first and last lines cannot be read and are strokes (h8-name-board-by-railing-lowres.jpg)
  hostel8Rust: [400, 262, (ctx, w, h) => {
    ctx.fillStyle = '#7b3d25';
    ctx.fillRect(0, 0, w, h);
    line(ctx, 'HARIHAR BHAWAN', w / 2, h * 0.3, 78, w * 0.86, '#d9cfc0', NARROW);
    line(ctx, 'HOSTEL No. 8', w / 2, h * 0.53, 44, w * 0.42, '#d9cfc0', NARROW);
    ctx.fillStyle = '#e6e2da';
    pointer(ctx, w / 2, h * 0.78, w * 0.6, h * 0.026, false);
  }],
  hostel8Grey: [400, 275, (ctx, w, h) => {
    ctx.fillStyle = '#9c917e';
    ctx.fillRect(0, 0, w, h);
    print(ctx, w * 0.3, h * 0.16, w * 0.4, 1, 10, '#c2b8a6');
    line(ctx, 'HARIHAR BHAWAN', w / 2, h * 0.42, 76, w * 0.84, '#cbc1af', NARROW);
    line(ctx, 'HOSTEL No. 8', w / 2, h * 0.63, 42, w * 0.4, '#cbc1af', NARROW);
    print(ctx, w * 0.33, h * 0.82, w * 0.34, 1, 10, '#c2b8a6');
  }],
  // on the gate's cabin (web-refs main-gate/gate-day-outside-front.jpg, gate-night-cabin-island.jpg): the notice,
  // and under it the chart of speed limits, whose heading can be read; its three rows are a vehicle drawn small
  // and a number, which the notes taken from the full-size photograph give as 20, 40 and 30
  noRoad: [220, 184, (ctx, w, h) => {
    board(ctx, w, h, '#ecebe6', '#8d8d88', 4);
    line(ctx, 'यह आम रास्ता', w / 2, h * 0.34, 62, w * 0.86, '#2a2a2a', HINDI);
    line(ctx, 'नहीं है', w / 2, h * 0.72, 62, w * 0.5, '#2a2a2a', HINDI);
  }],
  speedChart: [220, 242, (ctx, w, h) => {
    board(ctx, w, h, '#ecebe6', '#8d8d88', 3);
    line(ctx, 'SPEED LIMIT', w / 2, h * 0.1, 26, w * 0.8, '#2a2a2a', NARROW);
    ['20', '40', '30'].forEach((limit, i) => {
      const y = h * (0.32 + i * 0.26);
      ctx.fillStyle = '#2a2a2a';
      ctx.fillRect(w * 0.12, y - h * 0.035, w * 0.4, h * 0.07);
      ctx.fillRect(w * 0.2, y - h * 0.08, w * 0.2, h * 0.05);
      line(ctx, limit, w * 0.76, y, 32, w * 0.24, '#2a2a2a', LATIN);
    });
  }],
};

// (the sheet is as wide as the widest sign and twice as tall: the signs lie on it in rows, the tallest first, so that
// each row is of signs about as tall as one another and little of the sheet is left empty)
const SHEET = 2048;
const TALL = 4096;
let sheet = null;
const places = {};

/** Lays every sign on the sheet, in rows. */
function lay() {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET;
  canvas.height = TALL;
  const ctx = canvas.getContext('2d');
  const boards=Object.entries(SIGNS).sort(([,a],[,b])=>b[1]-a[1]);
  // First-fit decreasing shelf packing, with a small texture gutter. No
  // clipping even when new landmarks add a run of unusually wide signs.
  let layout = [];
  for (let scale=1; scale>=.25; scale-=.025) {
    const rows = [];
    let height=0;
    layout=[];
    for(const [name,[w,h,draw]] of boards) {
      const sw=Math.ceil(w*scale),sh=Math.ceil(h*scale);
      let row=rows.find(r=>r.x+sw<=SHEET);
      if(!row) {
        rows.push(row={x:0,y:height});
        height+=sh+8;
      }
      layout.push({name,w,h,draw,sw,sh,x:row.x,y:row.y});
      row.x+=sw+8;
    }
    if(height<=TALL) break;
  }
  for(const {name,w,h,draw,sw,sh,x,y} of layout){
    if(y+sh>TALL)throw new Error('Sign atlas overflow at '+name);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(sw/w,sh/h);
    ctx.beginPath();
    ctx.rect(0,0,w,h);
    ctx.clip();
    draw(ctx,w,h);
    ctx.restore();
    places[name]=[(x+.5)/SHEET,1-(y+sh-.5)/TALL,(x+sw-.5)/SHEET,1-(y+.5)/TALL];
  }
  sheet = new THREE.CanvasTexture(canvas);
  sheet.colorSpace = THREE.NoColorSpace;
  sheet.anisotropy = 8;
}

export function signSheet() {
  if (!sheet) lay();
  return sheet;
}

/** Where a sign is on the sheet: u and v of its bottom left corner, then of its top right. */
export function signUv(name) {
  if (!sheet) lay();
  return places[name];
}

/** How wide a sign is for its height. */
export const signShape = (name) => SIGNS[name][0] / SIGNS[name][1];
