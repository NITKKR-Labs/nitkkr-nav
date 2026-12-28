import {head} from './head.js';
import {hair} from './hair.js';
import {arm} from './arm.js';
import {tops} from './top.js';
import {bottoms} from './bottoms.js';

export function drawCast(b,J,P){
  head(b,J,P);
  hair(b,J,P);
  tops(b,J,P);
  arm(b,J,P,1);
  arm(b,J,P,-1);
  bottoms(b,J,P);
}
