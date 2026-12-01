import assert from 'node:assert/strict';
import { arrangeNodes, cloneSelection } from '../src/flow-studio/arrangement.js';

const nodes = [
  { id: 'a', x: 10, y: 20, w: 40, h: 30 },
  { id: 'b', x: 100, y: 90, w: 60, h: 50 },
  { id: 'c', x: 250, y: 240, w: 80, h: 70 },
];
const original = structuredClone(nodes);
assert(arrangeNodes(nodes, 'left').every(node => node.x === 10));
assert(arrangeNodes(nodes, 'right').every(node => node.x + node.w === 330));
assert(arrangeNodes(nodes, 'center').every(node => node.x + node.w / 2 === 170));
assert(arrangeNodes(nodes, 'top').every(node => node.y === 20));
assert(arrangeNodes(nodes, 'bottom').every(node => node.y + node.h === 310));
assert(arrangeNodes(nodes, 'middle').every(node => node.y + node.h / 2 === 165));
const horizontal = arrangeNodes(nodes, 'distribute-x').sort((a, b) => a.x - b.x);
assert.equal(horizontal[1].x - horizontal[0].x - horizontal[0].w, horizontal[2].x - horizontal[1].x - horizontal[1].w);
assert.equal(horizontal[0].x, nodes[0].x); assert.equal(horizontal[2].x, nodes[2].x);
const vertical = arrangeNodes(nodes, 'distribute-y').sort((a, b) => a.y - b.y);
assert.equal(vertical[1].y - vertical[0].y - vertical[0].h, vertical[2].y - vertical[1].y - vertical[1].h);
assert.deepEqual(nodes, original);
assert.equal(arrangeNodes(nodes.slice(0, 2), 'distribute-x').length, 0);
assert.equal(arrangeNodes(nodes.slice(0, 1), 'left').length, 0);
assert(arrangeNodes(nodes, 'width').every(node => node.w === 40));
assert(arrangeNodes(nodes, 'height').every(node => node.h === 30));

const grouped = [{ ...nodes[0], groupId: 'group' }, { ...nodes[1], groupId: 'group', containerId: 'a' }];
const edges = [{ id: 'e1', from: 'a', to: 'b', text: 'Sí', waypoints: [{ x: 40, y: 70 }] }, { id: 'outside', from: 'a', to: 'other', text: '' }];
let counter = 0;
const copies = cloneSelection(grouped, edges, () => `copy-${++counter}`, 36);
assert.equal(copies.nodes.length, 2); assert.equal(copies.edges.length, 1);
assert.equal(copies.nodes[0].x, 46); assert.equal(copies.nodes[1].containerId, copies.nodes[0].id);
assert.equal(copies.nodes[0].groupId, copies.nodes[1].groupId); assert.notEqual(copies.nodes[0].groupId, 'group');
assert.equal(copies.edges[0].from, copies.nodes[0].id); assert.equal(copies.edges[0].to, copies.nodes[1].id);
assert.deepEqual(copies.edges[0].waypoints, [{ x: 76, y: 106 }]);
assert.equal(edges[0].waypoints[0].x, 40);
console.log('Editor visual: alineación, distribución, tamaños y copias con grupos, contenedores y conexiones verificados.');
