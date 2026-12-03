import assert from 'node:assert/strict';
import { anchorAt, anchorPosition, connectionPath, connectionAnchors, nearestAnchor } from '../src/flow-studio/routing.js';
import { connectionRoutes } from '../src/flow-studio/crossings.js';
import { validateModel } from '../src/flow-studio/model.js';
import { curveGeometry } from '../src/flow-studio/curves.js';

const node = (id,x,y) => ({id,type:'process',text:id,x,y,w:100,h:100,color:'#ffffff'});
const a=node('a',0,0), b=node('b',300,0);
const fixed=connectionAnchors();
assert.equal(fixed.length,12);
for (const side of ['top','right','bottom','left']) assert.equal(fixed.filter(anchor=>anchor.side===side).length,3);
assert.deepEqual(nearestAnchor(b,{x:301,y:23}),{side:'left',fraction:.25,x:0,y:.25});
for (const node of [a,{...b,w:330,h:40}]) {
  for (const anchor of fixed) assert.deepEqual(nearestAnchor(node,anchorPosition(node,anchor)),anchor);
  for(let x=-10;x<node.w+10;x+=11) for(let y=-10;y<node.h+10;y+=13) {
    const pointer={x:node.x+x,y:node.y+y}, chosen=nearestAnchor(node,pointer), selected=anchorPosition(node,chosen);
    assert(fixed.some(anchor=>anchor.x===chosen.x && anchor.y===chosen.y));
    const distance=Math.hypot(selected.x-pointer.x,selected.y-pointer.y);
    assert(fixed.every(anchor=>{const point=anchorPosition(node,anchor);return distance<=Math.hypot(point.x-pointer.x,point.y-pointer.y)+1e-9;}));
  }
}
const anchor=anchorAt(b,{x:301,y:23});
assert.deepEqual(anchor,{side:'left',x:0,y:.23});
assert.deepEqual(anchorPosition(b,anchor),{x:300,y:23});
const edge={id:'ab',from:'a',to:'b',text:'Sí',fromPort:'right',toPort:'left',fromAnchor:{x:1,y:.8},toAnchor:{x:0,y:.23},routing:'straight'};
assert.deepEqual(connectionPath(edge,a,b).start,{x:100,y:80});
assert.deepEqual(connectionPath(edge,a,b).end,{x:300,y:23});
assert.deepEqual(connectionPath(edge,a,{...b,y:100}).end,{x:300,y:123});
const start=connectionPath({...edge,labelPosition:0},a,b), end=connectionPath({...edge,labelPosition:1,labelOffset:{x:12,y:20}},a,b);
assert.equal(start.x,100); assert.equal(start.y,70);
assert.equal(end.x,312); assert.equal(end.y,33);
const curve=curveGeometry({x:0,y:0},{x:100,y:100},'bottom','top');
assert.deepEqual(curve.points[0],{x:0,y:0});
assert.deepEqual(curve.points.at(-1),{x:100,y:100});
const curved=connectionPath({...edge,routing:'curve',labelPosition:1},a,b);
assert(Math.abs(curved.x-300)<1e-9); assert(Math.abs(curved.y-13)<1e-9);
const model={title:'Prueba',nodes:[a,b],edges:[edge]};
assert.doesNotThrow(()=>validateModel(JSON.parse(JSON.stringify(model))));
for (const anchor of [null,{x:2,y:0},{x:.3,y:.4},{x:NaN,y:0}]) assert.throws(()=>validateModel({...model,edges:[{...edge,toAnchor:anchor}]}));
assert.throws(()=>validateModel({...model,edges:[{...edge,labelPosition:2}]}));
const nodes=[node('l',0,100),node('r',400,100),node('t',200,-100),node('d',200,300)];
const edges=[{id:'h',from:'l',to:'r',fromPort:'right',toPort:'left',text:'',routing:'straight'},{id:'v',from:'t',to:'d',fromPort:'bottom',toPort:'top',text:'',routing:'straight'}];
const crossing={title:'Cruce',nodes,edges}, original=JSON.stringify(crossing);
const routes=connectionRoutes(crossing);
assert(!routes.get('h').d.includes('Q')); assert(routes.get('v').d.includes('Q'));
assert.equal(JSON.stringify(crossing),original);
assert(!connectionRoutes({...crossing,edges:[edges[0],{...edges[1],routing:'curve'}]}).get('v').d.includes(' Q'));
console.log('Conectores: anclaje exacto y persistente, etiquetas, validación y puentes de cruce verificados.');
