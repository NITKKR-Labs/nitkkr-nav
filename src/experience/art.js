// Rendering is independent of the weather and the simulation clock.
// The numeric codes are private to the resolve shader. Use IDs in links.
export const ART=Object.freeze([
  {id:'real',name:'Realism',code:0,detail:'Natural colour, reflected light and textured surfaces.'},
  {id:'film',name:'35 mm',code:10,grain:.041,detail:'Warm highlights, cool blacks and a fine film grain.'},
  {id:'anime',name:'Anime',code:7,detail:'Cel shading with linework drawn from the scene depth.'},
  {id:'storybook',name:'Storybook',code:8,paint:1.18,realism:.55,detail:'Ghibli-inspired watercolour, soft edges and sunlit greens.'},
  {id:'ink',name:'Manga',code:9,detail:'Black ink, paper grain and a halftone screen.'},
  {id:'gouache',name:'Gouache',code:1,paint:1.7,realism:.08,detail:'Opaque brushwork and broad areas of colour.'},
  {id:'bw',name:'Silver print',code:3,grain:.056,detail:'Monochrome with a warm white point.'},
  {id:'neon',name:'Ultraviolet',code:4,detail:'Magenta tones and cyan glints at dusk.'},
  {id:'plan',name:'Blueprint',code:2,detail:'White architectural linework on indigo.'},
  {id:'postcard',name:'Old REC',code:5,grain:.079,detail:'Faded warm colours on textured paper.'},
  {id:'retro',name:'8-bit',code:6,grain:0,realism:.24,detail:'Chunky pixels and a limited colour palette.'},
  {id:'woodcut',name:'Woodcut',code:11,detail:'Carved hatching in indigo and burnt orange.'}
]);
export function styleOf(id){return ART.find(t=>t.id===id)||ART[0];}
export const intensity=n=>Number.isFinite(+n)?Math.min(1,Math.max(0,+n)):1;
