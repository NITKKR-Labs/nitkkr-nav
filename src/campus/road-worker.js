import {buildRoadGrid} from './road-grid.js';
import {transferRoads} from './road-blocks.js';

self.onmessage=({data:options})=>{
  const {grid}=buildRoadGrid(options,{compact:true});
  self.postMessage(grid,transferRoads(grid));
};
