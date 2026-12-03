import assert from 'node:assert/strict';
import { segmentControls, moveSegment, segmentWaypoints } from '../src/flow-studio/segments.js';
import { connectionPath } from '../src/flow-studio/routing.js';

const base=[{x:0,y:0},{x:100,y:0},{x:100,y:100},{x:200,y:100}];
const original=JSON.stringify(base);
const moved=moveSegment(base,1,{x:140,y:50});
assert.deepEqual(moved,[{x:0,y:0},{x:140,y:0},{x:140,y:100},{x:200,y:100}]);
assert.equal(JSON.stringify(base),original);
for (const index of [0,2]) {
  const result=moveSegment(base,index,{x:90,y:70});
  assert.deepEqual(result[0],base[0]); assert.deepEqual(result.at(-1),base.at(-1));
  for (let i=1;i<result.length;i++) assert(result[i].x===result[i-1].x || result[i].y===result[i-1].y);
}
const line=[{x:0,y:0},{x:300,y:0}];
const detour=moveSegment(line,0,{x:150,y:80});
assert.equal(detour.length,6);
assert.deepEqual(detour[0],line[0]); assert.deepEqual(detour.at(-1),line.at(-1));
assert.equal(segmentControls(detour).length,5);
let route=detour;
for(let i=0;i<100;i++) {
  route=moveSegment(route,2,{x:150,y:90+i});
  assert.equal(route.length,6,'Moving an existing segment must not accumulate bends.');
}
const extra=moveSegment(base,1,{x:150,y:50},true);
assert(extra.length>base.length); assert.deepEqual(extra[0],base[0]); assert.deepEqual(extra.at(-1),base.at(-1));
const from={x:-100,y:-30,w:100,h:60}, to={x:300,y:-30,w:100,h:60};
const edge={text:'',routing:'orthogonal',fromPort:'right',toPort:'left',waypoints:segmentWaypoints(line,0,{x:150,y:80})};
const restored=connectionPath(JSON.parse(JSON.stringify(edge)),from,to);
assert.deepEqual(restored.points,detour);
console.log('Tramos: desplazamiento perpendicular, extremos fijos, nuevos desvíos, persistencia y 100 arrastres sin acumulación verificados.');
