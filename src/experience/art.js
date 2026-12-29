// Art is independent of weather and time. Stable IDs preserve links,
// saved choices and the style a host shares with a multiplayer room.
export const ART=Object.freeze([
  {id:'anime',name:'Anime',code:7,grain:.003,detail:'Brush-painted surfaces, inked figures and layered skies.'},
  {id:'real',name:'Natural',code:0,detail:'Natural light and textured surfaces.'},
  {id:'storybook',name:'Storybook',code:8,paint:1.18,realism:.55,detail:'Soft edges and watercolour skies.'},
  {id:'ink',name:'Manga',code:9,detail:'Black ink and halftone shadows.'}
].map(t=>Object.freeze(t)));
export const styleOf=id=>ART.find(t=>t.id===id)??ART[0];
export const intensity=n=>Number.isFinite(+n)?Math.min(1,Math.max(0,+n)):1;
