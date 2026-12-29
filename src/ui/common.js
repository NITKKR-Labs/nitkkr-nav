import {ArrowLeft,ArrowRight,ArrowUp,ArrowDown,Bike,CircleStop,ArrowUpRight,ArrowDownToLine,ArrowUpFromLine,
  Compass,Sun,Sunrise,Sunset,Moon,Cloud,Cloudy,CloudSun,CloudRain,CloudLightning,CloudFog,Snowflake,Leaf,Flower2,Wind,Droplets,
  CloudSunRain,Settings,Check,CheckCheck,Map as Fold,Menu,MenuSquare,Users,UserPlus,UserRound,UserRoundCheck,UserRoundX,UserRoundPlus,
  Plus,Minus,X,Search,HelpCircle,Info,SlidersHorizontal,Camera,Aperture,Image as Picture,Expand,Shrink,Fullscreen,Pause,Play,Square,Timer,RefreshCw,
  Eye,EyeOff,Footprints,PersonStanding,ChevronDown,ChevronUp,ChevronLeft,ChevronRight,ChevronsUp,DoorOpen,LogOut,DoorClosed,
  Volume2,VolumeX,Volume1,AudioLines,Music2,Headphones,Mic,MicOff,PhoneOff,ExternalLink,Mouse,Keyboard,Smartphone,Gamepad2,ChartNoAxesColumn,Move,
  Focus,Maximize,Minimize,Signal,Wifi,WifiOff,Radio,Radar,Flashlight,FlashlightOff,Scan,RotateCcw,RotateCw,Flag,Trophy,Medal,Target,Flame,
  BadgeCheck,Layers3,LocateFixed,MapPin,MapPinned,Route,Navigation,Navigation2,Star,Heart,Bookmark,BookOpen,LibraryBig,BookMarked,GraduationCap,
  Hotel,School,Building2,Building,House,Store,Utensils,Landmark,University,Trees,TreePine,Volleyball,Orbit,Activity,Clock3,SunMoon,
  Lightbulb,LampDesk,Fan,BedSingle,Armchair,Coffee,Bus,Plane,Clapperboard,Film,Video,PanelLeftClose,PanelLeftOpen,Grid2X2,SquareMousePointer,
  LockKeyhole,LockKeyholeOpen,Copy,Share2,QrCode,Crown,PartyPopper,Palette,Globe2,Pointer,MoveRight,Send,Hand,HandMetal,HeartHandshake,
  Smile,GalleryHorizontalEnd,Waypoints,MousePointer2,ArrowRightLeft,BetweenHorizontalStart,Sparkles,Mountain,AudioWaveform,
  NotebookPen,Ticket,Stamp,ScanLine,MousePointerClick,Link2,Ellipsis,Download,Trash2,Pencil} from 'lucide';
const icons={ArrowLeft,ArrowRight,ArrowUp,ArrowDown,Bike,CircleStop,ArrowUpRight,ArrowDownToLine,ArrowUpFromLine,
  Compass,Sun,Sunrise,Sunset,Moon,Cloud,Cloudy,CloudSun,CloudRain,CloudLightning,CloudFog,Snowflake,Leaf,Flower2,Wind,Droplets,
  CloudSunRain,Settings,Check,CheckCheck,Map:Fold,Menu,MenuSquare,Users,UserPlus,UserRound,UserRoundCheck,UserRoundX,UserRoundPlus,
  Plus,Minus,X,Search,HelpCircle,Info,SlidersHorizontal,Camera,Aperture,Picture,Expand,Shrink,Fullscreen,Pause,Play,Square,Timer,RefreshCw,
  Eye,EyeOff,Footprints,PersonStanding,ChevronDown,ChevronUp,ChevronLeft,ChevronRight,ChevronsUp,DoorOpen,LogOut,DoorClosed,
  Volume2,VolumeX,Volume1,AudioLines,Music2,Headphones,Mic,MicOff,PhoneOff,ExternalLink,Mouse,Keyboard,Smartphone,Gamepad2,ChartNoAxesColumn,Move,
  Focus,Maximize,Minimize,Signal,Wifi,WifiOff,Radio,Radar,Flashlight,FlashlightOff,Scan,RotateCcw,RotateCw,Flag,Trophy,Medal,Target,Flame,
  BadgeCheck,Layers3,LocateFixed,MapPin,MapPinned,Route,Navigation,Navigation2,Star,Heart,Bookmark,BookOpen,LibraryBig,BookMarked,GraduationCap,
  Hotel,School,Building2,Building,House,Store,Utensils,Landmark,University,Trees,TreePine,Volleyball,Orbit,Activity,Clock3,SunMoon,
  Lightbulb,LampDesk,Fan,BedSingle,Armchair,Coffee,Bus,Plane,Clapperboard,Film,Video,PanelLeftClose,PanelLeftOpen,Grid2X2,SquareMousePointer,
  LockKeyhole,LockKeyholeOpen,Copy,Share2,QrCode,Crown,PartyPopper,Palette,Globe2,Pointer,MoveRight,Send,Hand,HandMetal,HeartHandshake,
  Smile,GalleryHorizontalEnd,Waypoints,MousePointer2,ArrowRightLeft,BetweenHorizontalStart,Sparkles,Mountain,AudioWaveform,
  NotebookPen,Ticket,Stamp,ScanLine,MousePointerClick,Link2,Ellipsis,Download,Trash2,Pencil};
const paths={
  Waves:'<path d="M2 6q2 -2 5 0t5 0t5 0t5 0M2 12q2 -2 5 0t5 0t5 0t5 0M2 18q2 -2 5 0t5 0t5 0t5 0"/>',
  Drone:'<g><rect width="8" height="6" x="8" y="9" rx="2"/><path d="m6.5 6 2.8 3.4m8-3.4-2.8 3.4M6.5 18l2.8-3.4m8 3.4-2.8-3.4M11 12h2"/><circle cx="5" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="5" r="3"/><circle cx="19" cy="19" r="3"/></g>',
  Basketball:'<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2v20M5 5a9 9 0 0 1 0 14M19 5a9 9 0 0 0 0 14"/>',
  Football:'<circle cx="12" cy="12" r="9.8"/><path d="m12 8 4 3-1.5 4.5h-5L8 11zm0 0V4.6L9 3m3 1.6 3-1.7m1 8.1 3.3-1.1 1-3m-1 3 2.5 2.4m-7.3 3.2 2 3.2-.8 2.2m.8-2.2 3-.5m-10-2.7-2 3.2.8 2.2m-.8-2.2-3-.5M8 11 4.7 9.9l-1-3m1 3-2.5 2.4"/>',
  Cricket:'<path d="m17 3 4 4-10 10-4-4zM7 13l-4 4a2.83 2.83 0 0 0 4 4l4-4m-4 2-2-2"/><circle cx="19" cy="17.5" r="2.5"/><path d="m18 15.5 2 4"/>',
  Bat:'<path d="M5 13c-4-7 5-15 12-9 4 3 3 9-1 12a9 9 0 0 1-6 1l-4 5-4-4zM5 12l6 5"/><circle cx="19" cy="19" r="2"/>'
};
const svg=([tag,attrs,nodes=[]])=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'>'+nodes.map(svg).join('')+'</'+tag+'>';
const glyphs={};
export function icon(name,size=19,cl=''){
  if(!name)return '';
  const pathsFor=glyphs[name]??=paths[name]||(icons[name]||icons.Info)[2].map(svg).join('');
  return '<svg class="icon '+cl+'" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+pathsFor+'</svg>';
}
export const $=s=>document.getElementById(s),all=(s,root=document)=>Array.from(root.querySelectorAll(s));
export const esc=value=>(''+(value??'')).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll("'",'&#39;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function btn(action,label,name='',style='',more=''){
  return '<button type="button" data-act="'+esc(action)+'" class="btn '+style+'" '+more+'>'+icon(name,18)+esc(label)+'</button>';
}
export const tool=(action,name,title,style='',more='')=>'<button type="button" data-act="'+esc(action)+'" class="tool '+style+'" aria-label="'+esc(title)+'" title="'+esc(title)+'" '+more+'>'+icon(name,20)+'</button>';
export const toggle=(action,title,on,symbol,details='',extra='')=>'<button type="button" class="line toggle" role="switch" aria-checked="'+!!on+'" data-act="'+action+'" '+extra+'>'+icon(symbol,19)+'<span>'+esc(title)+(details?'<small>'+esc(details)+'</small>':'')+'</span><i></i></button>';
export const jump=(action,title,symbol,details='',key='',tail='ChevronRight')=>'<button type="button" class="line link" data-act="'+action+'">'+icon(symbol,20)+'<span>'+esc(title)+(details?'<small>'+esc(details)+'</small>':'')+'</span>'+(key?'<kbd>'+esc(key)+'</kbd>':icon(tail,16))+'</button>';
const fillLevel=(value,min,max)=>clamp((value-min)/(max-min),0,1)*100+'%';
export function paintRange(input){
  input.style.setProperty('--level',fillLevel(input.value,input.min,input.max));
}
export function slider(id,label,min,max,step,value,display=value) {
  return '<label class="range" for="'+id+'"><span>'+esc(label)+'<output id="'+id+'-value">'+esc(display)+'</output></span><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'" style="--level:'+fillLevel(value,min,max)+'"></label>';
}
export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi)), dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const metres=m=>m<995?Math.round(m)+' m':(m/1000).toFixed(1)+' km';
export const two=n=>String(n).padStart(2,'0');
export const duration=n=>two(Math.floor(Math.max(0,n)/60))+':'+two(Math.floor(Math.max(0,n)%60));
export const setText=(node,s)=>{if(node&&node.textContent!==''+s)node.textContent=s;};
export const get=(k,def)=>{try{return JSON.parse(localStorage.getItem('kkr.'+k))??def;}catch{return def;}};
export const set=(k,v)=>{try{localStorage.setItem('kkr.'+k,JSON.stringify(v));}catch{}};
export async function copy(text){
  try{await navigator.clipboard.writeText(text);return true;}catch{}
  const el=document.createElement('textarea');
  Object.assign(el.style,{position:'fixed',left:'-100vw',top:'0'});
  el.value=text;document.body.append(el);
  el.focus();el.select();
  try{return document.execCommand('copy');}catch{return false;}finally{el.remove();}
}
