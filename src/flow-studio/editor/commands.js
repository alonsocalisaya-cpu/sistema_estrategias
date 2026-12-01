import { arrangeNodes, cloneSelection } from '../arrangement.js';
import { isContainer } from '../shapes.js';
import { contains, assignContainers } from './containers.js';

let clipboard = null, pasteOffset = 36;
const selectedNodes = () => model.nodes.filter(node => selectionIds().includes(node.id));

function expandedSelection() {
  const nodes = selectedNodes(), ids = new Set(nodes.map(node => node.id));
  for (const container of nodes.filter(isContainer)) for (const node of model.nodes) if (contains(container, node)) ids.add(node.id);
  return model.nodes.filter(node => ids.has(node.id));
}

function applyPositions(changes) {
  const targets = new Map(changes.map(change => [change.id, change]));
  const original = new Map(model.nodes.map(node => [node.id, { ...node }]));
  const movements = new Map(changes.map(change => [change.id, { x: change.x - original.get(change.id).x, y: change.y - original.get(change.id).y }]));
  for (const node of model.nodes) {
    if (targets.has(node.id)) { Object.assign(node, targets.get(node.id)); continue; }
    const container = changes.map(change => original.get(change.id)).find(container => isContainer(container) && contains(container, node));
    if (container) { const move = movements.get(container.id); node.x += move.x; node.y += move.y; movements.set(node.id, move); }
  }
  for (const edge of model.edges) {
    const from = movements.get(edge.from), to = movements.get(edge.to);
    if (edge.waypoints && from && to && from.x === to.x && from.y === to.y) edge.waypoints = edge.waypoints.map(point => ({ x: point.x + from.x, y: point.y + from.y }));
  }
  assignContainers();
}

export function arrangeSelection(action) {
  const nodes = selectedNodes();
  if (nodes.length < (action.startsWith('distribute') ? 3 : 2)) return toast(action.startsWith('distribute') ? 'Selecciona al menos tres figuras para distribuir.' : 'Selecciona al menos dos figuras para alinear.');
  snapshot(); applyPositions(arrangeNodes(nodes, action)); render();
}

export function executeCommand(action) {
  const nodes = expandedSelection();
  if (action === 'copy') {
    if (!nodes.length) return toast('Selecciona las figuras que quieres copiar.');
    clipboard = structuredClone({ nodes, edges: model.edges }); pasteOffset = 36;
    return toast('Selección copiada dentro del editor.');
  }
  if (action === 'paste') {
    if (!clipboard) return toast('Primero copia una selección en este editor.');
    snapshot();
    const copies = cloneSelection(clipboard.nodes, clipboard.edges, uid, pasteOffset); pasteOffset += 36;
    model.nodes.push(...copies.nodes); model.edges.push(...copies.edges);
    groupSelection = new Set(copies.nodes.map(node => node.id)); selected = copies.nodes[0]?.id || null; render(); return;
  }
  if (action === 'select-all') { groupSelection = new Set(model.nodes.map(node => node.id)); selected = model.nodes[0]?.id || null; render(); return; }
  if (action === 'duplicate') { duplicate(); return; }
  if (action === 'delete') { remove(); return; }
  if (!nodes.length) return toast('Selecciona una o varias figuras.');
  if (action === 'group' && nodes.length < 2) return toast('Selecciona al menos dos figuras para agrupar.');
  snapshot();
  if (action === 'group') { const id = uid(); nodes.forEach(node => { node.groupId = id; }); }
  if (action === 'ungroup') nodes.forEach(node => { delete node.groupId; });
  if (action === 'front' || action === 'back') {
    const ids = new Set(nodes.map(node => node.id)), selectedItems = model.nodes.filter(node => ids.has(node.id)), remaining = model.nodes.filter(node => !ids.has(node.id));
    model.nodes = action === 'front' ? [...remaining, ...selectedItems] : [...selectedItems, ...remaining];
  }
  render();
}

export function installCommands() {
  const originalDown = nodeDown;
  nodeDown = function (event, node) {
    if (node.groupId && !event.shiftKey && mode === 'select') {
      groupSelection = new Set(model.nodes.filter(item => item.groupId === node.groupId).map(item => item.id)); selected = node.id;
    }
    originalDown(event, node);
  };
  document.addEventListener('keydown', event => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName) || inlineEditor) return;
    const key = event.key.toLowerCase(), control = event.ctrlKey || event.metaKey;
    if (control && ['c', 'v', 'g'].includes(key)) {
      event.preventDefault();
      executeCommand(key === 'c' ? 'copy' : key === 'v' ? 'paste' : event.shiftKey ? 'ungroup' : 'group'); return;
    }
    if (!control && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key) && selectedNodes().length) {
      event.preventDefault(); const step = event.shiftKey ? 10 : 1;
      const dx = event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0;
      const dy = event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0;
      snapshot(); applyPositions(selectedNodes().map(node => ({ ...node, x: node.x + dx, y: node.y + dy }))); render();
    }
  });
}

export function applyPreset(color) {
  const nodes = selectedNodes(); if (!nodes.length) return toast('Selecciona una figura para darle formato.');
  snapshot(); nodes.forEach(node => { node.color = color; }); render();
}
