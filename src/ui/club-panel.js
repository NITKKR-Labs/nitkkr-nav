import {$,btn,esc,icon,setText,toggle} from './common.js';
import {clockText} from '../experience/seasons.js';

const evening=17.5;
const timing={now:'Go now',clear:'Clear sky',evening:'Evening'};

export function makeClubPanel(r,app){
  const {social,activities,locate,climate,phone}=r;
  let selected='',revision='';

  function availability(){
    const sky=climate.state(),clubs=social.clubVisits(),state=social.getState();
    const playing=activities.getState().id||r.cycle.state.slalom||state.workout||
      ['playing','joining'].includes(social.pitch?.status);
    const blocked=locate.on||r.privateMode()?'gps':playing?'game':!state.crowd?'crowd':'';
    // The clock can advance while the sheet is open. Invalidate a pending
    // choice if the change described by its confirmation no longer applies.
    const key=[blocked,sky.weather.id,sky.live,sky.requested,sky.sync,!!sky.pass,...clubs.map(c=>c.mode)].join('/');
    return {clubs,blocked,sky,key};
  }
  function change(club,sky){
    const reset=club.mode==='evening';
    const warning=reset?'Set the time to '+clockText(evening)+' and the weather to clear?':
      'Switch to clear weather and keep the current time?';
    const effects=[];
    if(sky.live||sky.requested)effects.push('live weather');
    if(sky.sync)effects.push('clock sync');
    if(reset&&sky.pass)effects.push('time lapse');
    const detail=effects.length?' This turns off '+effects.join(' and ')+'.':'';
    return '<div id="club-change"><p id="club-warning">'+warning+detail+'</p><div class="actions">'+
      btn('club/'+club.id+'/confirm','Change and go',reset?'Sunset':'Sun','primary','aria-describedby="club-warning"')+
      btn('club/'+club.id+'/cancel','Cancel','','ghost')+'</div></div>';
  }
  function html(){
    const {clubs,blocked,sky,key}=availability();
    revision=key;
    if(blocked)selected='';
    let intro='<div class="club-now">'+icon(sky.weather.icon,17)+'<span id="club-hour">'+clockText(sky.hour)+
      '</span> · '+esc(sky.weather.name)+'</div><p class="caption-text">Choose a spot, then '+
      (phone?'tap the prompt':'press <kbd>E</kbd>')+' to join.</p>';
    if(blocked==='crowd')intro=toggle('toggle/crowd','Campus life',false,'Users','Turn on to visit clubs.');
    if(blocked==='game')intro='<p class="caption-text">Finish your activity before visiting a club.</p>'+
      btn('resume','Back to activity','Play','primary full');
    if(blocked==='gps')intro='<p class="caption-text">Stop GPS to return to your walk and visit clubs.</p>'+
      (locate.on?btn('gps','Stop GPS','LocateFixed','primary full'):'');
    return intro+clubs.map(club=>{
      const expand=selected===club.id;
      const attr=blocked?' disabled':club.mode==='now'?'':' aria-expanded="'+expand+'"';
      return '<button type="button" class="activity" data-act="club/'+club.id+'"'+attr+'>'+
        '<span class="game-glyph">'+icon(club.icon,21)+'</span><span><strong>'+esc(club.name)+
        '</strong><span>'+esc(club.where)+'</span></span>'+
        (blocked?'':'<small class="'+club.mode+'">'+timing[club.mode]+'</small>'+icon(expand?'ChevronDown':'ChevronRight',16))+
        '</button>'+(expand?change(club,sky):'');
    }).join('');
  }
  function show(){selected='';}
  function refresh(id){
    app.refresh();
    if(id)$('panel-body').querySelector('[data-act="club/'+id+'"]')?.focus({preventScroll:true});
    $('club-change')?.scrollIntoView({block:'nearest'});
  }
  function tick(){
    const {sky,key}=availability();
    if(key!==revision){show();refresh();}
    setText($('club-hour'),clockText(sky.hour));
  }
  function visit(id,action){
    if(app.panel!=='clubs')return;
    const {clubs,blocked,key}=availability();
    const club=clubs.find(c=>c.id===id);
    if(!club||blocked||key!==revision){show();refresh();return;}
    if(club.mode!=='now'&&action!=='confirm'){
      selected=selected===id?'':id;
      refresh(id);return;
    }
    if(action==='confirm'&&selected!==id)return;
    const at=club.destination?.arrive;
    if(!at||!r.canStand(at.x,at.z))return r.notify('This approach is blocked');
    if(club.mode!=='now'){
      climate.weather('clear');
      if(club.mode==='evening'){climate.pass(0);climate.hour(evening);}
    }
    app.travel(club.destination);
  }
  return {html,show,tick,visit};
}
