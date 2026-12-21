// See research/field-notes.md. These are historic programme counts, not a
// statement about current allocations. Room identifiers inside are simulated.
export const RESIDENCES = {
  h1:  { blocks:2, floors:3, rooms:76,  beds:3, wall:'#f2e6c8', trim:'#784132', tone:'#a55244', style:'brick', extras:['games','lounge'] },
  h2:  { blocks:2, floors:3, rooms:82,  beds:3, wall:'#ede7cc', trim:'#315f74', tone:'#af6142', style:'brick', extras:['games','study'] },
  h3:  { blocks:2, floors:3, rooms:84,  beds:3, wall:'#f0dbbf', trim:'#693733', tone:'#b24836', style:'brick', extras:['lounge','games'] },
  h4:  { blocks:3, floors:3, rooms:240, beds:1, wall:'#ebe3c6', trim:'#397776', tone:'#a45339', style:'jali', extras:['study','games'] },
  h5:  { blocks:3, floors:3, rooms:240, beds:1, wall:'#e9e2cc', trim:'#406282', tone:'#b65648', style:'jali', extras:['games','study'] },
  h6:  { blocks:3, floors:3, rooms:162, beds:1, wall:'#efe9d5', trim:'#1b74a0', tone:'#a04133', style:'jali', extras:['office','games'] },
  h7:  { blocks:4, floors:4, rooms:351, beds:1, wall:'#eee6ce', trim:'#5e4433', tone:'#bb6c55', style:'round', extras:['games','lounge'] },
  h8:  { blocks:4, floors:4, rooms:350, beds:1, wall:'#f3e8c9', trim:'#623925', tone:'#d49877', style:'round', extras:['study','games'] },
  h9:  { blocks:4, floors:4, rooms:350, beds:1, wall:'#f1e5c8', trim:'#485d6d', tone:'#cf8564', style:'round', extras:['games','lounge'] },
  h10: { blocks:2, floors:5, rooms:1067,beds:1, wall:'#ebede7', trim:'#2e5875', tone:'#7193a6', style:'tower', extras:['gym','library','games','lounge'] },
  h11: { blocks:2, floors:6, rooms:304, beds:1, wall:'#eeeee7', trim:'#24517b', tone:'#7195a5', style:'tower', extras:['lounge','gym','games'] },
  gh1: { blocks:2, floors:2, rooms:40,  beds:3, wall:'#f1dfc1', trim:'#5a768b', tone:'#a74834', style:'brick', extras:['study','lounge'] },
  gh2: { blocks:3, floors:3, rooms:198, beds:1, wall:'#f4e6b9', trim:'#48596b', tone:'#ac5842', style:'brick', extras:['computing','lounge','guest'] },
  gh3: { blocks:3, floors:3, rooms:292, beds:1, wall:'#f4ddc4', trim:'#447b89', tone:'#c87d69', style:'gallery', extras:['cafe','guest','games'] },
  gh4: { blocks:2, floors:5, rooms:600, beds:1, wall:'#f4f1e7', trim:'#455564', tone:'#8399a4', style:'tower', extras:['gym','library','study','games','cafe'] }
};

export const residenceLabels = {
  B26:'h1', B32:'h2', B33:'h2', B22:'h3', B23:'h4', B27:'h4',
  B8:'h5', B9:'h6', B4:'h7', B5:'h8', B6:'h9', B2:'h10', A1:'h11',
  A4:'gh1', A14:'gh2', A12:'gh2', A20:'gh2', A5:'gh3', B3:'gh4'
};
export function roomBeds(id, n) {
  if(id==='h10') return n<=20 ? 3 : n<=39 ? 2 : 1;
  if(id==='h11') return n<=100 ? 2 : n<=243 ? 2 : 1;
  if(id==='h2' && n>79 || id==='h3' && n>82) return 1;
  return RESIDENCES[id].beds;
}
// The plan of B3 has two low red terrace roofs inside a white ring. Leave
// the terraces at the lower height and add the column screens separately.
const changes = {
  A4:{name:'Alaknanda Bhawan', wall:'brick', colour:'#b67561', trim:'#e9ddd0', look:'slab', rail:true},
  A12:{name:'Bhagirathi Bhawan',wall:'brick',colour:'#b36b56',look:'room',trim:'#dac7b0',panel:true},
  A14:{name:'Bhagirathi Bhawan',wall:'brick',colour:'#b36b56',look:'room',trim:'#dac7b0',panel:true},
  A20:{name:'Bhagirathi Bhawan',wall:'brick',colour:'#b36b56',look:'room',trim:'#dac7b0',panel:true},
  A5:{name:'Cauvery Bhawan',wall:'brick',colour:'#e2bf72',look:'room',trim:'#68858e',bands:true,roof:'solar'},
  B3:{name:'Kalpana Chawla Hostel',family:'h10',wall:'plaster',colour:'#e5e1d5',trim:'#f1ede1',rail:true,roof:null,holes:[
    [[-342.2,234.9],[-315.1,239.0],[-319.1,265.9],[-346.5,261.8]],
    [[-303.5,240.5],[-276.7,244.5],[-280.4,271.3],[-307.6,267.2]]
  ]},
};
export function residenceDetail(b) {
  const id=residenceLabels[b.label];
  if(!id) return b;
  return {...b,...changes[b.label],levels:RESIDENCES[id].floors,residence:id};
}
