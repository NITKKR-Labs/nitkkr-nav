// Brushwork, as a picture that repeats: dabs and short strokes, some lighter than the ground they lie on and some
// darker, and a scatter of stones. The ground reads it at several sizes, so a meadow seen from off is made of
// marks at every scale, as a painted one is. R is the tone, G a loaded flat brush,
// B the stones, A the gaps and overlapping leaves in a canopy.
import * as THREE from 'three';

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The long axis follows the material (roller on the court, lane on the
// road, course on a wall). A dry edge will often split into two bristles.
// Keep an asymmetric silhouette even at the low mip levels.
function brushPlate(g, size) {
  const random = mulberry(39154);
  const stamp = (shape, x, y, a, w, h, grey, radius) => {
    const u = Math.cos(a), v = Math.sin(a);
    g.fillStyle = `rgb(${grey},${grey},${grey})`;
    for (let i = -size; i <= size; i += size) {
      if (x + i < -radius || x + i > size + radius) continue;
      for (let j = -size; j <= size; j += size) {
        if (y + j < -radius || y + j > size + radius) continue;
        g.setTransform(u*w, v*w, -v*h, u*h, x+i, y+j);
        g.fill(shape);
      }
    }
  };
  const brushes = [
    new Path2D('M-1 -.24 L-.78 -.78 -.45 -.65 -.18 -.96 .38 -.77 1 -.3 .41 -.4 .88 -.1 .61 .03 .79 .25 .32 .18 .68 .54 .18 .45 -.33 .8 -.59 .58 -.87 .76 Z'),
    new Path2D('M-1 .27 Q-.58 -.18 -.89 -.4 L-.61 -.53 -.36 -.94 .66 -.62 .28 -.52 .95 -.12 .52 -.17 1 .34 .43 .4 .15 .9 -.44 .52 -.39 .73 Z'),
    new Path2D('M-1 -.28 Q-.27 -.92 .26 -.55 L.8 -.36 .23 -.22 1 .09 .4 .51 -.19 .32 -.52 .6 Z'),
  ];
  g.fillStyle = '#808080';
  g.fillRect(0, 0, size, size);
  const scale = size/512;
  for (let group = 0; group < 127; group++) {
    const x = random()*size, y = random()*size;
    const a = (random()-.5)*.49, w = (17+random()*55)*scale;
    const h = (.09+random()*.37)*w, dir = random()<.51?-1:1;
    const tone = (22+random()*67)*dir;
    for (let k = 0; k < 6; k++) {
      const width = w*(k ? .18+random()*.61 : 1);
      const height = h*(k ? .08+random()*.43 : 1);
      const dx = k ? w*(random()-.5)*1.8 : 0;
      const dy = k ? h*(random()-.5)*2.7 : 0;
      const value = Math.round(128+tone*(.46+random()*.79));
      stamp(brushes[Math.floor(random()*3)], x+dx, y+dy+dx*a, a+(random()-.5)*.18,
        width, height, value, width+height);
    }
  }
  g.resetTransform();
  const brush = g.getImageData(0, 0, size, size).data;
  g.fillStyle = '#000';
  g.fillRect(0, 0, size, size);
  const leaf = new Path2D('M-1 0 C-.33 -1.08 .38 -1.42 .98 -.21 C.42 .27 -.19 1.67 -1 0');
  for (let i = 0; i < 96; i++) {
    const x = random()*size, y = random()*size, a = random()*6.283;
    const n = 3+Math.floor(random()*8);
    for (let k = 0; k < n; k++) {
      const side = k%2 ? 1 : -1, reach = (k-n/2)*6.4*scale;
      const w = (5+random()*12)*scale, h = w*(.35+random()*.42);
      const lateral = (.3+random())*w*side;
      stamp(leaf, x+reach*Math.cos(a)-lateral*Math.sin(a),
        y+reach*Math.sin(a)+lateral*Math.cos(a), a+side*(.47+random()*.94),
        w, h, Math.round(128+random()*127), w+h);
    }
  }
  g.resetTransform();
  const leafMask = g.getImageData(0, 0, size, size).data;
  return { brush, leafMask };
}

export function createStrokes(renderer, size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const random = mulberry(8128);
  g.fillStyle = 'rgb(128,0,0)';
  g.fillRect(0, 0, size, size);
  /** An ellipse, drawn again wherever it crosses an edge, so the picture repeats without a seam. */
  const mark = (x, y, rx, ry, turn, style) => {
    g.fillStyle = style;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (x + ox < -rx - ry || x + ox > size + rx + ry || y + oy < -rx - ry || y + oy > size + rx + ry) continue;
        g.beginPath();
        g.ellipse(x + ox, y + oy, rx, ry, turn, 0, Math.PI * 2);
        g.fill();
      }
    }
  };
  // broad soft patches first, then strokes on them, then small dabs
  for (let i = 0; i < 70; i++) mark(random() * size, random() * size, 26 + random() * 44, 12 + random() * 20, random() * Math.PI, `rgba(${random() < 0.5 ? 86 : 172},0,0,0.5)`);
  for (let i = 0; i < 420; i++) {
    const tone = random() < 0.52 ? 40 + random() * 60 : 160 + random() * 80;
    mark(random() * size, random() * size, 7 + random() * 16, 2 + random() * 4, random() * Math.PI, `rgba(${Math.round(tone)},0,0,0.85)`);
  }
  for (let i = 0; i < 900; i++) {
    const tone = random() < 0.5 ? 30 + random() * 60 : 170 + random() * 85;
    mark(random() * size, random() * size, 2 + random() * 4, 1 + random() * 2, random() * Math.PI, `rgb(${Math.round(tone)},0,0)`);
  }
  // stones, in loose groups
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 9; k++) {
    const cx = random() * size;
    const cy = random() * size;
    const n = 2 + Math.floor(random() * 5);
    for (let i = 0; i < n; i++) {
      mark(cx + (random() - 0.5) * 90, cy + (random() - 0.5) * 90, 4 + random() * 9, 3 + random() * 5, random() * Math.PI, 'rgb(0,0,255)');
    }
  }
  const data = g.getImageData(0, 0, size, size).data;
  g.globalCompositeOperation = 'source-over';
  const { brush, leafMask } = brushPlate(g, size);
  // A data texture avoids the browser premultiplying the colour channels
  // by the unrelated leaf mask. Keep the original canvas UV convention.
  for (let i=0; i<data.length; i+=4) {
    data[i+1] = brush[i];
    data[i+3] = leafMask[i];
  }
  const texture = new THREE.DataTexture(new Uint8Array(data.buffer), size, size);
  texture.flipY = true;
  texture.needsUpdate = true;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  // (always seen at a low angle)
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}
