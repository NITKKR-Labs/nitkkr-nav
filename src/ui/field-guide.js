const $=id=>document.getElementById(id);
const filter=$('filter'), q=$('q'), group=$('category'), evidence=$('evidence');
const normalize=s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f’']/g,'').replace(/[\s-]+/g,' ').trim();
const entries=Array.from(document.querySelectorAll('#entries article'),el=>({
  el,group:el.dataset.group,basis:el.dataset.basis,
  text:normalize(el.dataset.alias+' '+[...el.children].map(child=>child.textContent).join(' '))
}));
function update(){
  const terms=normalize(q.value).replace(/\b(gh|h)\s+(\d+)\b/g,'$1$2').split(' ');
  let total=0;
  for(const item of entries){
    const show=(!group.value||group.value===item.group)&&
      (!evidence.value||evidence.value===item.basis)&&terms.every(w=>/^(?:h|gh)\d+$/.test(w)?item.text.split(' ').includes(w):item.text.includes(w));
    item.el.hidden=!show;
    if(show)total++;
  }
  $('count').textContent=total===0?'No stops found':total+(total===1?' stop':' stops');
  $('clear').hidden=!(q.value||group.value||evidence.value);
  $('empty').hidden=total>0;
}
filter.hidden=false;
filter.addEventListener('input',update);
filter.addEventListener('reset',()=>queueMicrotask(()=>{update();q.focus()}));
function target(){
  const card=$(location.hash.slice(1));
  if(!card?.matches('article'))return;
  if(card.hidden){q.value=group.value=evidence.value='';update()}
  card.scrollIntoView({block:'start'});
}
window.addEventListener('hashchange',target);
window.addEventListener('pageshow',update);
update();
if(location.hash)target();
