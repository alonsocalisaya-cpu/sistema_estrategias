import { curveGeometry } from './curves.js';
import { simplifyPolyline } from './waypoints.js';
export const PORTS = ['top', 'right', 'bottom', 'left'];
export const ROUTING_STYLES = ['orthogonal', 'straight', 'curve'];
export const ANCHOR_FRACTIONS = [.25, .5, .75];

export function connectionAnchors() {
  return PORTS.flatMap(side => ANCHOR_FRACTIONS.map(fraction => ({
    side, fraction,
    x: side === 'left' ? 0 : side === 'right' ? 1 : fraction,
    y: side === 'top' ? 0 : side === 'bottom' ? 1 : fraction,
  })));
}

export function nearestAnchor(node, point) {
  return connectionAnchors().reduce((best, anchor) => {
    const current = anchorPosition(node, anchor), previous = anchorPosition(node, best);
    return Math.hypot(point.x-current.x,point.y-current.y) < Math.hypot(point.x-previous.x,point.y-previous.y) ? anchor : best;
  });
}

export function portPosition(node, side) {
  return ({ top: { x: node.x + node.w / 2, y: node.y }, right: { x: node.x + node.w, y: node.y + node.h / 2 }, bottom: { x: node.x + node.w / 2, y: node.y + node.h }, left: { x: node.x, y: node.y + node.h / 2 } })[side];
}

export function nearestPort(node, point) {
  return PORTS.reduce((best, side) => {
    const current = portPosition(node, side), previous = portPosition(node, best);
    return Math.hypot(point.x - current.x, point.y - current.y) < Math.hypot(point.x - previous.x, point.y - previous.y) ? side : best;
  }, 'top');
}

export function anchorAt(node, point) {
  const x = Math.max(0, Math.min(1, (point.x - node.x) / node.w));
  const y = Math.max(0, Math.min(1, (point.y - node.y) / node.h));
  const distances = [y * node.h, (1-x) * node.w, (1-y) * node.h, x * node.w];
  const side = PORTS[distances.indexOf(Math.min(...distances))];
  return { side, x: side === 'left' ? 0 : side === 'right' ? 1 : x, y: side === 'top' ? 0 : side === 'bottom' ? 1 : y };
}

export function anchorPosition(node, anchor) { return { x: node.x + anchor.x * node.w, y: node.y + anchor.y * node.h }; }

function endpoints(edge, from, to) {
  const horizontal = Math.abs(to.x - from.x) > Math.abs(to.y - from.y) * 1.25;
  const startSide = PORTS.includes(edge.fromPort) ? edge.fromPort : horizontal ? (to.x > from.x ? 'right' : 'left') : (to.y > from.y ? 'bottom' : 'top');
  const endSide = PORTS.includes(edge.toPort) ? edge.toPort : horizontal ? (to.x > from.x ? 'left' : 'right') : (to.y > from.y ? 'top' : 'bottom');
  return { start: edge.fromAnchor ? anchorPosition(from, edge.fromAnchor) : portPosition(from, startSide), end: edge.toAnchor ? anchorPosition(to, edge.toAnchor) : portPosition(to, endSide), startSide, endSide };
}

function orthogonalPoints(anchors) {
  const points = [anchors[0]];
  for (let i = 1; i < anchors.length; i++) {
    const previous = points.at(-1), next = anchors[i];
    if (previous.x !== next.x && previous.y !== next.y) points.push({ x: next.x, y: previous.y });
    points.push({ ...next });
  }
  return simplifyPolyline(points);
}

export function connectionPath(edge, from, to) {
  const { start, end, startSide, endSide } = endpoints(edge, from, to);
  let points;
  if (edge.waypoints?.length) points = [start, ...edge.waypoints, end];
  else if (edge.fromAnchor || edge.toAnchor) {
    const clearance = Math.min(28, Math.max(8, Math.hypot(end.x-start.x,end.y-start.y)/3));
    const offset = (point, side) => ({ x: point.x + (side === 'right' ? clearance : side === 'left' ? -clearance : 0), y: point.y + (side === 'bottom' ? clearance : side === 'top' ? -clearance : 0) });
    const a = offset(start, startSide), b = offset(end, endSide);
    const horizontalStart = ['left', 'right'].includes(startSide), horizontalEnd = ['left', 'right'].includes(endSide);
    let bends;
    if (horizontalStart && horizontalEnd) {
      const x = startSide === endSide ? (startSide === 'right' ? Math.max(a.x,b.x)+28 : Math.min(a.x,b.x)-28) : (a.x+b.x)/2;
      bends = [{x,y:a.y},{x,y:b.y}];
    } else if (!horizontalStart && !horizontalEnd) {
      const y = startSide === endSide ? (startSide === 'bottom' ? Math.max(a.y,b.y)+28 : Math.min(a.y,b.y)-28) : (a.y+b.y)/2;
      bends = [{x:a.x,y},{x:b.x,y}];
    } else bends = [horizontalStart ? {x:b.x,y:a.y} : {x:a.x,y:b.y}];
    points = [start,a,...bends,b,end];
  }
  else if (startSide === 'bottom' && endSide === 'bottom') {
    const y = Math.max(start.y, end.y) + 50;
    points = [start, { x: start.x, y }, { x: end.x, y }, end];
  } else if (startSide === 'left' || startSide === 'right') {
    const x = (start.x + end.x) / 2;
    points = [start, { x, y: start.y }, { x, y: end.y }, end];
  } else {
    const y = (start.y + end.y) / 2;
    points = [start, { x: start.x, y }, { x: end.x, y }, end];
  }
  if (edge.routing === 'straight' && !edge.waypoints?.length) points = [start, end];
  if (edge.routing !== 'straight' && edge.routing !== 'curve') points = orthogonalPoints(points);
  let d = points.map((point, index) => `${index ? 'L' : 'M'}${point.x} ${point.y}`).join(' ');
  let labelPoints = points;
  if (edge.routing === 'curve') {
    const curve = curveGeometry(start, end, startSide, endSide, edge.waypoints);
    d = curve.d; labelPoints = curve.points;
  }
  const lengths = labelPoints.slice(1).map((point, i) => Math.hypot(point.x-labelPoints[i].x, point.y-labelPoints[i].y));
  let distance = lengths.reduce((a,b)=>a+b,0) * (edge.labelPosition ?? .5), label = labelPoints[0];
  for (let i=0; i<lengths.length; i++) {
    if (distance <= lengths[i] || i === lengths.length-1) { const t=lengths[i] ? distance/lengths[i] : 0; label={x:labelPoints[i].x+(labelPoints[i+1].x-labelPoints[i].x)*t,y:labelPoints[i].y+(labelPoints[i+1].y-labelPoints[i].y)*t}; break; }
    distance -= lengths[i];
  }
  return { d, x: label.x + (edge.labelOffset?.x || 0), y: label.y - 10 + (edge.labelOffset?.y || 0), points, boundsPoints: labelPoints, start, end };
}

export function diagramBounds(model, padding = 60) {
  if (!model.nodes.length) return { x: 0, y: 0, width: 800, height: 500 };
  const points = model.nodes.flatMap(node => [{ x: node.x, y: node.y }, { x: node.x + node.w, y: node.y + node.h }]);
  const nodes = new Map(model.nodes.map(node => [node.id, node]));
  for (const edge of model.edges) {
    const route = connectionPath(edge, nodes.get(edge.from), nodes.get(edge.to));
    points.push(...route.points, ...route.boundsPoints, { x: route.x - edge.text.length * 3, y: route.y - 18 }, { x: route.x + edge.text.length * 3, y: route.y + 18 });
  }
  const x = Math.min(...points.map(point => point.x)) - padding, y = Math.min(...points.map(point => point.y)) - padding;
  return { x, y, width: Math.max(...points.map(point => point.x)) - x + padding, height: Math.max(...points.map(point => point.y)) - y + padding };
}
