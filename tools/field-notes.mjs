// Pre-render the guide so even a device without WebGL can search and read
// the evidence. Publish only the map labels and the reviewed notes.
import {readFileSync} from 'node:fs';
import {GROUPS,provenance} from '../src/ui/place-groups.js';
function read(name){
  return JSON.parse(readFileSync(new URL('../src/campus/data/'+name+'.json',import.meta.url),'utf-8'));
}
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const choices=(groups)=>Object.entries(groups).map(([id,[label]])=>'<option value="'+id+'">'+label+'</option>').join('');
export function fieldNotes(){
  return {
    name:'field-notes',
    transformIndexHtml(html){
      if(!html.includes('<!--field-guide-->'))return;
      const {places}=read('places'), evidence=read('evidence');
      if(new Set(places.map(p=>p.id)).size!==places.length||places.length!==Object.keys(evidence).length)
        throw new Error('The place index and evidence register disagree');
      const links=new Set();
      const visits=['football-ground','main-gate','nit-post','oat','sharma-food-spot','food-point','golden-jubilee','sports-complex','lake'];
      const priority=p=>visits.includes(p.id)?visits.indexOf(p.id):100;
      const cards=places.sort((a,b)=>priority(a)-priority(b)).map(p=>{
        const {id,group,name,short}=p;
        const record=evidence[id];
        if(!/^[a-z0-9-]+$/.test(id)||!GROUPS[group]||!provenance[record?.basis]||!record.note||!record.links?.length)
          throw new Error('Missing evidence for '+id);
        const type=record.basis;
        const sources=record.links.map(({url,label})=>{
          if(new URL(url).protocol!=='https:'||!label)throw new Error('Invalid reference for '+id);
          links.add(url);
          return '<li><a href="'+escape(url)+'" target="_blank" rel="noopener noreferrer">'+escape(label)+' <span aria-hidden="true">↗</span></a></li>';
        }).join('');
        const code=/^(?:gh|h)\d+/.exec(id)?.[0]?.toUpperCase();
        const tag=code?code+' · ':'';
        const visit='index.html?skip=1&amp;place='+id+(id==='football-ground'?'&amp;theme=native&amp;hour=18.25&amp;weather=clear':'');
        const aliases=[short,id.split('-').join(' '),id==='food-point'?"moxie moxy":'',id==='nit-post'?'nit chowk chauk':''].filter(Boolean);
        return '<article id="'+id+'" data-group="'+group+'" data-basis="'+type+'" data-alias="'+escape(aliases.join(' '))+'">'+
          '<div class="overline"><span>'+tag+GROUPS[group][0]+'</span><span class="'+type+'">'+provenance[type][0]+'</span></div>'+
          '<h3><a href="#'+id+'">'+escape(name)+'</a></h3><p>'+escape(record.note)+'</p>'+
          '<ul aria-label="Sources">'+sources+'</ul>'+
          '<a class="visit" aria-label="Visit '+escape(name)+' in 3D" href="./'+visit+'">Visit in 3D <span aria-hidden="true">→</span></a></article>';
      }).join('\n');
      const legend=Object.entries(provenance).map(([id,[name,,note]])=>
        '<div><dt class="'+id+'">'+name+'</dt><dd>'+note+'</dd></div>').join('');
      return html.replace('<!--field-guide-->','').replace('<!--entries-->',()=>cards)
        .replace('<!--groups-->',choices(GROUPS)).replace('<!--evidence-->',choices(provenance))
        .replace('<!--legend-->',legend).replaceAll('<!--count-->',String(places.length))
        .replace('<!--links-->',String(links.size));
    }
  };
}
