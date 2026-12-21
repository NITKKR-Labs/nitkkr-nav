// The offline camera uses the same map, simulations and art controls as
// the walking view. Each pair is [east, south, height, heading, tilt, FOV].
import {pitchView} from '../../src/experience/pitch-camera.js';
export const fps=24;
const field=(...v)=>{
  const {x,z,y,turn,pitch,fov}=pitchView(...v);
  return [x,z,y,turn,pitch,fov];
};
const shot=(id,beats,from,to,extras={})=>({id,count:beats*15,from,to,...extras});
const evening={hour:18.25,date:'2026-05-06'};
export const shots=[
  shot('arrival',5,[611,19,1.25,267.7,4,44],[604.2,17,1.59,268.3,3.1,47],
    {theme:'gold',weather:'after',date:'2026-03-25',hour:17.32,opening:true}),
  shot('skyline',4,[158,201,130,343,-25,50],[127,159,109,342,-24,48],
    {theme:'gold',hour:16.53}),
  shot('avenue',3,[484.2,-12.14,1.52,270,1,54],[478.6,-12.52,1.64,274,2.1,55],
    {theme:'native',weather:'after',hour:16.6}),
  shot('jubilee',3,[96,-54,21.8,333,-5,47],[80,-52.4,18.6,341,-5,48],
    {hour:16.5,title:'Golden Jubilee'}),
  shot('tricolour',3,[48.5,-2,1.45,13,13,48],[54,-2,1.28,6,15,47],{hour:9.43}),
  shot('library',2,[-68,67.4,1.71,278,3.6,48],[-74.5,65.4,1.5,278,4,48],{hour:16.78}),
  shot('study',3,[.16,0,-.25,-63,0,58],[-.44,.94,-.32,-69,-1,54],
    {room:{id:'library',space:'library'},theme:'gold',hour:17.89,relative:true}),
  shot('hostels',3,[305,805,99,328,-23,49],[278,761,74,333,-22,47],
    {date:'2026-04-27',hour:8.75}),
  shot('kalpana',3,[-217,263,2.6,282,11,49],[-220,257.8,2.38,274,12,48],
    {hour:9.42,title:'Kalpana Chawla'}),
  shot('harihar',2,[224.6,696.1,1.84,24,7.7,51],[227.6,694.6,1.73,18,10.5,52],
    {theme:'gold',hour:17.08,date:'2026-10-15'}),
  shot('room',3,[.03,0,-.1,1,-3,61],[.39,.85,-.24,-6,-4,56],
    {room:{id:'h8',room:33},theme:'gold',hour:17.6,relative:true}),
  shot('kiosk',2,[207.6,168.1,1.6,249,1,49],[205.1,171.2,1.44,260,2,49],
    {hour:16.33}),
  shot('sports',3,[62,-177,101,327,-37,52],[32,-204,85,334,-39,51],
    {hour:15.85,title:'Sports Complex'}),
  shot('water',3,[200.5,-271.6,1.27,23,-5,51],[207.4,-270.65,1.03,18,-4.5,49],
    {hour:16.59}),
  shot('ball',2,[-102.7,-185.45,1.65,29,9,53],[-99.43,-186.96,1.46,14,11,48],{hour:16}),
  shot('warmup',4,field(-1.5079,-18.4097,1.01,57,1,57),field(-1.0874,-17.5569,1.12,51,1,55),
    {...evening,training:.26,title:'Football'}),
  shot('triangle',3,field(13.5962,-20.5986,1,253,2,53),field(13.1916,-19.217,1.12,256,2.8,56),
    {...evening,training:1.7}),
  shot('call',2,field(5.1004,-18.952,1.1,311,0.6,44),field(4.5358,-18.712,1.22,319,-1,44),
    {...evening,mode:'receive'}),
  shot('pass',4,[0,0,0,0,0,0],[0,0,0,0,0,0],
    {...evening,mode:'pass',title:'First touch'}),
  shot('mixed',4,field(-17.2607,9.7678,1.54,131,-3,52),field(-15.5928,11.6862,1.31,121,-1,58),
    {...evening,mode:'match',at:140.375,title:'4v4'}),
  shot('through',3,field(11.0634,18.0121,0.93,294,1,52),field(9.4472,12.5315,1.24,315,-2,50),
    {...evening,mode:'match',at:142.875}),
  shot('replay',4,field(-8.6275,-5.1106,1.04,110,-4.9,52),field(-8.2977,-5.5547,1.11,114,-5.4,52),
    {...evening,mode:'goal',rate:.34,at:144.75}),
  shot('lights',3,field(2.5656,-25.2404,0.66,162,3,63),field(1.2726,-25.8116,0.95,156,1.9,65),
    {...evening,training:.68,hour:19.35}),
  shot('lake',3,[-328.15,592.16,1.28,320,-3.3,47],[-331,588.4,1.46,322,-2,49],
    {hour:7.24,date:'2026-03-25',theme:'gold',weather:'clear'}),
  shot('rain',3,[534.67,8.44,1.51,273,0,53],[528.16,8.82,1.52,271,1.2,52],
    {hour:13.55,theme:'native',weather:'rain'}),
  shot('styles',6,[54,-1.62,1.62,4,14,49],[49.4,-1.62,1.47,12,15.5,48],
    {hour:10.12,styles:['real','anime','storybook']}),
  shot('festival',5,[153.9,-86,1.91,347,1,51],[147,-89.2,1.66,354,1.5,50],
    {theme:'diwali',hour:21.36,weather:'after',closing:true})
];


