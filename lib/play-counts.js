// Public vocabulary shared with the write-only Pages function. There is
// deliberately no free text, arbitrary event name, player or room identifier.
export const GAME_ORIGIN='https://nitkkr-walk.pages.dev';
export const MILESTONES=[1,5,10,20,30];
export const DESTINATIONS=[
  'h1','h2','h3','h4','h5','h6','h7','h8','h9','h10','h11','gh1','gh2','gh3','gh4',
  'girls-hostels','h1-mess','h2-mess','h3-mess','main-gate','kuk-gate','main-building',
  'golden-jubilee','senate-hall','library','jubilee-hall','exam-hall','oat','workshops',
  'siemens','mca-mba','ccn','ece','computer-engineering','physics','humanities','civil',
  'electrical','mechanical','applied-mechanics','energy','robotics','chemistry',
  'mathematics','soft-computing','data-science','vlsi','six-lecture-halls','mca','mba',
  'lecture-hall-complex','market','food-point','sharma-food-spot','jagdeep-juice',
  'nescafe','gol-canteen','walk-in-cafe','sbi','post-office','atm','health-centre',
  'guest-house','substation','sports-complex','outdoor-gym','hostel-basketball',
  'open-badminton','lawn-tennis','handball','cricket-nets','kabaddi','kho-kho',
  'ball-badminton','sports-ground','football-ground','swimming-pool','badminton-hall',
  'basketball-court','volleyball-courts','tennis-court','tank','nit-post','prem-milan-chauk',
  'shiv-temple','saraswati-temple','mandir','flag-lawn','central-park','fountain-bridge',
  'ae-lawns','children-park','lake','staff-west','staff-north-west','staff-south-west',
  'staff-east','staff-north-east'
];
export const GAMES=['first-touch','fours','football','keep-ups','room-football','basketball',
  'cricket','swimming','pool','circuit','treadmill','track','tag','tabletennis','slalom'];
export const STYLES=['anime','real','storybook','ink'];
export const SKIES=['clear','gold','cloud','after','rain','storm','mist','snow','leaves','blossom'];
export const FEATURES=['map','route','indoors','flight','cycle','gesture','photo','dog','first','third'];
const group=(prefix,ids)=>ids.map(id=>prefix+'_'+id);
export const FLAGS=new Set([
  'open','explore','ready','entry','explored_entry','active','early_exit','load_error',
  'runtime_error','context_lost','load_fast','load_mid','load_slow','load_hidden',
  'room_panel','connecting','joined','host','shared','party_3','party_4','voice_joined',
  'room_error','reconnecting','activity','completed','destination',
  'mode_auto','mode_balanced','mode_ultra','mode_recovery',
  'pack_low','pack_medium','pack_high','pack_ultra',
  ...group('min',MILESTONES),...group('place',DESTINATIONS),...group('game',GAMES),
  ...group('finish',GAMES),...group('use',FEATURES),...group('art',STYLES),...group('sky',SKIES)
]);
export const LIMITS=Object.freeze({seconds:900,shared_seconds:900,
  fps_under30:180,fps_30:180,fps_45:180,fps_60:180});
export const istDay=ms=>Math.floor((ms+19800000)/86400000);
export const dayKey=day=>new Date(day*86400000).toISOString().slice(0,10);
export const maxBody=6144;

// Return a fresh, canonically ordered bag of nonzero integer increments.
export function increments(input){
  if(!input||typeof input!=='object'||Array.isArray(input))return null;
  const keys=Object.keys(input).sort();
  if(!keys.length)return null;
  const result=Object.create(null);
  for(const key of keys){
    const max=FLAGS.has(key)?1:Object.hasOwn(LIMITS,key)?LIMITS[key]:0;
    const n=input[key];
    if(!Number.isSafeInteger(n)||n<=0||n>max)return null;
    result[key]=n;
  }
  if((result.shared_seconds||0)>(result.seconds||0)+1)return null;
  return result;
}
