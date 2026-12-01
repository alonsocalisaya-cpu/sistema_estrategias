import { connectionPath } from './routing.js';

// Only the later connector jumps: crossings stay distinct from joined endpoints.
export function connectionRoutes(model) {
  const nodes = new Map(model.nodes.map(node => [node.id, node]));
  const routes = new Map(model.edges.map(edge => [edge.id, connectionPath(edge, nodes.get(edge.from), nodes.get(edge.to))]));
  const previous = [];
  for (const edge of model.edges) {
    const route = routes.get(edge.id);
    if (edge.routing === 'curve') continue;
    let d = `M${route.start.x} ${route.start.y}`;
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i-1], b = route.points[i], dx = b.x-a.x, dy = b.y-a.y, length = Math.hypot(dx,dy);
      if (!length) continue;
      const ux = dx/length, uy = dy/length, hits = [];
      for (const [c,e] of previous) {
        const ex = e.x-c.x, ey = e.y-c.y, cross = dx*ey-dy*ex;
        if (Math.abs(cross) < 1e-8) continue;
        const t = ((c.x-a.x)*ey-(c.y-a.y)*ex)/cross;
        const u = ((c.x-a.x)*dy-(c.y-a.y)*dx)/cross;
        if (t*length > 10 && (1-t)*length > 10 && u > .001 && u < .999) hits.push(t*length);
      }
      let last = -Infinity;
      for (const distance of hits.sort((a,b)=>a-b)) {
        if (distance-last < 18) continue;
        const x = a.x+ux*distance, y = a.y+uy*distance, radius = 7;
        d += ` L${x-ux*radius} ${y-uy*radius} Q${x-uy*radius*2} ${y+ux*radius*2} ${x+ux*radius} ${y+uy*radius}`;
        last = distance;
      }
      d += ` L${b.x} ${b.y}`;
    }
    route.d = d;
    previous.push(...route.points.slice(1).map((point,i)=>[route.points[i],point]));
  }
  return routes;
}
