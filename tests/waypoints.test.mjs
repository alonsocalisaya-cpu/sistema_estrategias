import assert from 'node:assert/strict';
import { bendControls, moveBend, simplifyPolyline, midpointOnPath } from '../src/flow-studio/waypoints.js';
import { connectionPath } from '../src/flow-studio/routing.js';

const from = { x:0, y:0, w:100, h:60 }, to = { x:400, y:200, w:100, h:60 };
for (const routing of ['orthogonal', 'straight', 'curve']) {
  const edge = { routing, text:'' };
  const original = JSON.stringify(edge);
  const control = bendControls(edge, connectionPath(edge, from, to));
  assert.equal(control.length, 1);
  assert.equal(control[0].kind, 'edge-new-bend');
  assert.equal(JSON.stringify(edge), original, 'Rendering/selecting must not store generated elbows.');
  moveBend(edge, 0, { x:240, y:100 }, true);
  for (let i=0; i<100; i++) {
    const controls = bendControls(edge, connectionPath(edge, from, to));
    assert.equal(controls.length, 1);
    assert.equal(controls[0].kind, 'edge-bend');
    moveBend(edge, controls[0].index, { x:240+i, y:100+i });
    assert.equal(edge.waypoints.length, 1, 'Repeated drags must not accumulate orthogonal elbows.');
  }
  const before = structuredClone(edge.waypoints);
  connectionPath(edge, from, {...to,y:500});
  assert.deepEqual(edge.waypoints, before, 'Reconnecting endpoints must not create controls.');
}
const points=[{x:0,y:0},{x:0,y:0},{x:10,y:0},{x:20,y:0},{x:20,y:10},{x:20,y:20}];
assert.deepEqual(simplifyPolyline(points),[{x:0,y:0},{x:20,y:0},{x:20,y:20}]);
assert.equal(points.length,6, 'Simplification must not mutate saved arrays.');
assert.deepEqual(simplifyPolyline([{x:0,y:0},{x:20,y:0},{x:10,y:0}]),[{x:0,y:0},{x:20,y:0},{x:10,y:0}], 'Keep intentional reversals.');
assert.deepEqual(midpointOnPath([{x:0,y:0},{x:100,y:0},{x:100,y:300}]),{x:100,y:100});
const manual={text:'',waypoints:[{x:150,y:80},{x:300,y:180}]};
moveBend(manual,1,{x:310,y:190});
assert.deepEqual(manual.waypoints,[{x:150,y:80},{x:310,y:190}]);
console.log('Puntos de ajuste: 100 arrastres por tipo sin acumulación; selección, extremos y simplificación sin pérdida de codos verificados.');
