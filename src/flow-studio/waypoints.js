const samePoint = (a, b) => a.x === b.x && a.y === b.y;

// Remove only redundant geometry, preserving corners, endpoints and reversals.
export function simplifyPolyline(points) {
  const result = [];
  for (const point of points) {
    if (result.length && samePoint(result.at(-1), point)) continue;
    while (result.length >= 2) {
      const a = result.at(-2), b = result.at(-1);
      const cross = (b.x-a.x)*(point.y-b.y)-(b.y-a.y)*(point.x-b.x);
      const forward = (b.x-a.x)*(point.x-b.x)+(b.y-a.y)*(point.y-b.y);
      if (Math.abs(cross) > 1e-8 || forward < 0) break;
      result.pop();
    }
    result.push({ x: point.x, y: point.y });
  }
  return result;
}

export function midpointOnPath(points) {
  const lengths = points.slice(1).map((point, i) => Math.hypot(point.x-points[i].x, point.y-points[i].y));
  let remaining = lengths.reduce((sum, length) => sum+length, 0)/2;
  for (let i=0; i<lengths.length; i++) {
    if (remaining <= lengths[i]) {
      const t = lengths[i] ? remaining/lengths[i] : 0;
      return { x: points[i].x+(points[i+1].x-points[i].x)*t, y: points[i].y+(points[i+1].y-points[i].y)*t };
    }
    remaining -= lengths[i];
  }
  return { ...points[0] };
}

// Edit explicit user controls only; generated orthogonal elbows stay derived.
export function bendControls(edge, route) {
  if (edge.waypoints?.length) return edge.waypoints.map((point, index) => ({ point, index, kind: 'edge-bend' }));
  return [{ point: midpointOnPath(route.boundsPoints || route.points), index: 0, kind: 'edge-new-bend' }];
}

export function moveBend(edge, index, point, create = false) {
  if (create) edge.waypoints = [{ x: point.x, y: point.y }];
  else if (edge.waypoints?.[index]) edge.waypoints[index] = { x: point.x, y: point.y };
}
